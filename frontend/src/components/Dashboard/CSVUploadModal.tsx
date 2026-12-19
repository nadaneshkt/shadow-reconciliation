import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';

const API_BASE = "http://localhost:8000";

interface ColumnMapping {
  date: string | null;
  amount: string | null;
  currency: string | null;
  description: string | null;
  type: string | null;
  reference: string | null;
}

interface PreviewRow {
  [key: string]: string;
}

interface MappingTemplate {
  id: string;
  name: string;
  source_key: string;
  column_map: ColumnMapping;
  created_at: string;
  updated_at: string;
}

interface CSVUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: () => void;
}

export default function CSVUploadModal({ isOpen, onClose, onUploadSuccess }: CSVUploadModalProps) {
  const [step, setStep] = useState<'upload' | 'mapping' | 'preview'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    date: null,
    amount: null,
    currency: null,
    description: null,
    type: null,
    reference: null
  });
  const [allRows, setAllRows] = useState<PreviewRow[]>([]);
  const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Template state
  const [templates, setTemplates] = useState<MappingTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);

  const fetchTemplates = useCallback(async () => {
    setIsLoadingTemplates(true);
    try {
      const response = await fetch(`${API_BASE}/api/mapping-templates/`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
      }
    } catch (err) {
      console.warn('Failed to fetch mapping templates:', err);
    } finally {
      setIsLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    if (step === 'mapping' && templates.length === 0) {
      fetchTemplates();
    }
  }, [step, templates.length, fetchTemplates]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file && file.type === 'text/csv') {
      setFile(file);
      setError(null);
      // Parse headers
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const lines = text.split('\n');
        const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
        setHeaders(headers);
        setStep('mapping');
        // Reset template selection when new file is uploaded
        setSelectedTemplateId('');
        setMapping({
          date: null,
          amount: null,
          currency: null,
          description: null,
          type: null,
          reference: null
        });
      };
      reader.readAsText(file);
    } else {
      setError('Please upload a valid CSV file');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv']
    },
    multiple: false
  });

  const handleMappingChange = (field: keyof ColumnMapping, value: string) => {
    setMapping(prev => ({
      ...prev,
      [field]: value === '' ? null : value
    }));
  };

  const handleTemplateSelect = (templateId: string) => {
    if (!templateId) {
      setSelectedTemplateId('');
      return;
    }
    const template = templates.find(t => t.id === templateId);
    if (template) {
      setSelectedTemplateId(templateId);
      setMapping(template.column_map);
      // Auto-fill source if not set
      if (!source) {
        setSource(template.source_key);
      }
    }
  };

  const handlePreview = async () => {
    if (!file) return;
    
    setIsUploading(true);
    setError(null);

    try {
      // First, map columns
      const formData = new FormData();
      formData.append('csv_file', file);
      
      const mapResponse = await fetch(`${API_BASE}/transactions/map-columns`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      if (!mapResponse.ok) {
        throw new Error('Failed to map columns');
      }

      // Show preview data (first 5 rows)
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
        const dataLines = lines.slice(1); // Skip header, keep all data rows
        const rows = dataLines.map(line => {
          const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
          const row: PreviewRow = {};
          headers.forEach((header, index) => {
            row[header] = values[index] || '';
          });
          return row;
        });
        setAllRows(rows);
        setPreviewData(rows.slice(0, 5)); // Show first 5 rows in preview
        setStep('preview');
        // Suggest template name based on source
        if (!templateName && source) {
          setTemplateName(`${source} Template`);
        }
      };
      reader.readAsText(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsUploading(false);
    }
  };

  // Function to convert date to ISO format
  const convertDateToISO = (dateStr: string): string => {
    if (!dateStr) return '';
    
    try {
      // Try to parse the date string
      const date = new Date(dateStr);
      
      // Check if the date is valid
      if (isNaN(date.getTime())) {
        throw new Error('Invalid date');
      }
      
      // Return in ISO format (YYYY-MM-DD)
      return date.toISOString().split('T')[0];
    } catch {
      console.warn('Could not parse date:', dateStr);
      return dateStr; // Return original if parsing fails
    }
  };

  const saveTemplate = async () => {
    if (!saveAsTemplate || !templateName.trim()) return;
    
    try {
      const response = await fetch(`${API_BASE}/api/mapping-templates/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          name: templateName.trim(),
          source_key: source.trim() || 'unknown',
          column_map: mapping,
        }),
      });
      if (!response.ok) {
        console.warn('Failed to save mapping template');
      } else {
        fetchTemplates(); // Refresh template list
      }
    } catch (err) {
      console.warn('Failed to save mapping template:', err);
    }
  };

  const handleUpload = async () => {
    console.log('Upload button clicked!');
    console.log('File:', file);
    console.log('Source:', source);
    console.log('Mapping:', mapping);
    console.log('Rows to upload:', allRows.length);
    
    if (!file) {
      setError('No file selected');
      return;
    }
    
    if (!source || source.trim() === '') {
      // Auto-generate source name from filename if not provided
      const autoSource = file.name.replace('.csv', '').replace(/[^a-zA-Z0-9]/g, ' ');
      setError(`Please provide a source name. You can use: ${autoSource}`);
      return;
    }
    
    setIsUploading(true);
    setError(null);

    try {
      console.log('Starting upload process...');
      
      // Transform all CSV rows using the selected column mapping
      const transformedData = allRows
        .map((row, index) => {
          console.log(`Processing row ${index + 1}:`, row);
          
          const transformed: {
            date?: string;
            amount?: string;
            currency?: string;
            type?: string;
            description?: string;
            reference?: string;
          } = {};
          
          // Map the original column names to the expected column names
          if (mapping.date && row[mapping.date]) {
            transformed.date = convertDateToISO(row[mapping.date]);
          }
          if (mapping.amount && row[mapping.amount]) {
            transformed.amount = row[mapping.amount];
          }
          if (mapping.currency && row[mapping.currency]) {
            transformed.currency = row[mapping.currency];
          }
          if (mapping.type && row[mapping.type]) {
            transformed.type = row[mapping.type];
          }
          if (mapping.description && row[mapping.description]) {
            transformed.description = row[mapping.description];
          }
          if (mapping.reference && row[mapping.reference]) {
            transformed.reference = row[mapping.reference];
          }
          
          console.log(`Transformed row ${index + 1}:`, transformed);
          return transformed;
        })
        .filter(row => {
          // Filter out rows that don't have the required fields
          const hasRequiredFields = row.date && row.amount && row.currency && row.type;
          if (!hasRequiredFields) {
            console.log('Filtering out row with missing required fields:', row);
          }
          return hasRequiredFields;
        });

      console.log('Final transformed data (after filtering):', transformedData);

      if (transformedData.length === 0) {
        throw new Error('No valid rows found after filtering. Please check your CSV data and column mapping.');
      }

      // Create a new CSV with the transformed data
      const csvContent = [
        // Header row
        ['date', 'amount', 'currency', 'type', 'description', 'reference'].join(','),
        // Data rows
        ...transformedData.map(row => [
          row.date || '',
          row.amount || '',
          row.currency || '',
          row.type || '',
          row.description || '',
          row.reference || ''
        ].join(','))
      ].join('\n');

      console.log('CSV content:', csvContent);

      // Create a new file with the transformed data
      const transformedFile = new File([csvContent], file.name, { type: 'text/csv' });

      const formData = new FormData();
      formData.append('file', transformedFile);
      formData.append('source', source.trim());

      console.log('Sending request to backend...');
      const response = await fetch(`${API_BASE}/transactions/upload-csv`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.log('Error data:', errorData);
        throw new Error(errorData.detail || 'Failed to upload CSV');
      }

      const result = await response.json();
      console.log('Upload successful:', result);

      // Save template if requested
      await saveTemplate();

      console.log('Calling onUploadSuccess...');
      onUploadSuccess();
      console.log('Closing modal...');
      onClose();
    } catch (err) {
      console.log('Upload error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      console.log('Setting isUploading to false');
      setIsUploading(false);
    }
  };

  const resetModal = () => {
    setStep('upload');
    setFile(null);
    setSource('');
    setHeaders([]);
    setMapping({
      date: null,
      amount: null,
      currency: null,
      description: null,
      type: null,
      reference: null
    });
    setAllRows([]);
    setPreviewData([]);
    setError(null);
    setSelectedTemplateId('');
    setSaveAsTemplate(false);
    setTemplateName('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">
            {step === 'upload' && 'Upload CSV File'}
            {step === 'mapping' && 'Map Columns'}
            {step === 'preview' && 'Preview & Upload'}
          </h2>
          <button
            onClick={() => {
              resetModal();
              onClose();
            }}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {step === 'upload' && (
          <div>
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              <input {...getInputProps()} />
              <div className="text-4xl mb-4">📁</div>
              {isDragActive ? (
                <p className="text-blue-600">Drop the CSV file here...</p>
              ) : (
                <div>
                  <p className="text-gray-600 mb-2">Drag & drop a CSV file here, or click to select</p>
                  <p className="text-sm text-gray-500">Supports: .csv files</p>
                </div>
              )}
            </div>

            <div className="mt-4">
              <label htmlFor="source-input" className="block text-sm font-medium text-gray-700 mb-2">
                Data Source Name
              </label>
              <input
                id="source-input"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g., Bank Statement, ERP System, etc."
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>
        )}

        {step === 'mapping' && (
          <div>
            <p className="text-gray-600 mb-4">
              Map your CSV columns to our transaction fields. Required fields are marked with *.
            </p>
            
            {/* Load Saved Template */}
            {templates.length > 0 && (
              <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                <label htmlFor="template-select" className="block text-sm font-medium text-gray-700 mb-2">
                  Load Saved Template
                </label>
                <select
                  id="template-select"
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateSelect(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md"
                  disabled={isLoadingTemplates}
                >
                  <option value="">-- Select a saved template --</option>
                  {templates.map(template => (
                    <option key={template.id} value={template.id}>
                      {template.name} ({template.source_key})
                    </option>
                  ))}
                </select>
                {isLoadingTemplates && <p className="text-xs text-gray-500 mt-1">Loading templates...</p>}
              </div>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="date-select" className="block text-sm font-medium text-gray-700 mb-1">
                    Date * <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="date-select"
                    value={mapping.date || ''}
                    onChange={(e) => handleMappingChange('date', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select column...</option>
                    {headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="amount-select" className="block text-sm font-medium text-gray-700 mb-1">
                    Amount * <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="amount-select"
                    value={mapping.amount || ''}
                    onChange={(e) => handleMappingChange('amount', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select column...</option>
                    {headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="currency-select" className="block text-sm font-medium text-gray-700 mb-1">
                    Currency * <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="currency-select"
                    value={mapping.currency || ''}
                    onChange={(e) => handleMappingChange('currency', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select column...</option>
                    {headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="type-select" className="block text-sm font-medium text-gray-700 mb-1">
                    Type * <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="type-select"
                    value={mapping.type || ''}
                    onChange={(e) => handleMappingChange('type', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select column...</option>
                    {headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="description-select" className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <select
                    id="description-select"
                    value={mapping.description || ''}
                    onChange={(e) => handleMappingChange('description', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select column...</option>
                    {headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reference-select" className="block text-sm font-medium text-gray-700 mb-1">
                    Reference
                  </label>
                  <select
                    id="reference-select"
                    value={mapping.reference || ''}
                    onChange={(e) => handleMappingChange('reference', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select column...</option>
                    {headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setStep('upload')}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Back
              </button>
              <button
                onClick={handlePreview}
                disabled={!mapping.date || !mapping.amount || !mapping.currency || !mapping.type || isUploading}
                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {isUploading ? 'Processing...' : 'Preview & Upload'}
              </button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div>
            <p className="text-gray-600 mb-4">
              Preview of your data (first 5 rows):
            </p>
            
            <div className="mb-4">
              <label htmlFor="preview-source-input" className="block text-sm font-medium text-gray-700 mb-2">
                Data Source Name *
              </label>
              <input
                id="preview-source-input"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g., Bank Statement, ERP System, etc."
                className="w-full p-2 border border-gray-300 rounded-md"
              />
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300">
                <thead>
                  <tr className="bg-gray-50">
                    {headers.map(header => (
                      <th key={header} className="border border-gray-300 px-3 py-2 text-left text-sm font-medium">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewData.map((row, index) => (
                    <tr key={index}>
                      {headers.map(header => (
                        <td key={header} className="border border-gray-300 px-3 py-2 text-sm">
                          {row[header] || ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Save as Template */}
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsTemplate}
                  onChange={(e) => setSaveAsTemplate(e.target.checked)}
                  className="rounded border-gray-300 text-blue-500 focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-gray-700">Save this mapping as a template</span>
              </label>
              {saveAsTemplate && (
                <div className="mt-3">
                  <label htmlFor="template-name-input" className="block text-sm font-medium text-gray-700 mb-1">
                    Template Name *
                  </label>
                  <input
                    id="template-name-input"
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="e.g., Razorpay Settlement, Amazon Seller Report"
                    className="w-full p-2 border border-gray-300 rounded-md"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setStep('mapping')}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Back
              </button>
              <button
                onClick={() => {
                  
                  handleUpload();
                }}
                disabled={isUploading || !source.trim()}
                className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {isUploading ? 'Uploading...' : 'Upload Transactions'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
} 