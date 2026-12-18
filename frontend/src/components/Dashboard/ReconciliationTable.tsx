import { useEffect, useState } from "react";

interface Transaction {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  status: string;
  source?: string;
}

interface BackendTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  currency: string;
  type: string;
  reference?: string;
  source?: string;
  status?: string;
}

interface ReconciliationTableProps {
  onTransactionsChange: (transactions: Transaction[]) => void;
}

function ReconciliationTable({ onTransactionsChange }: ReconciliationTableProps) {
  // Ideally fetched from your API
  // Implement pagination, filtering, and comments
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([]);

  // Loading, pagination, and error
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter controls
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minDebit, setMinDebit] = useState('');
  const [maxDebit, setMaxDebit] = useState('');
  const [minCredit, setMinCredit] = useState('');
  const [maxCredit, setMaxCredit] = useState('');
  const [source, setSource] = useState('');
  // Add filter state for apply/reset
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: '',
    endDate: '',
    minDebit: '',
    maxDebit: '',
    minCredit: '',
    maxCredit: '',
    source: '',
  });

  // Pagination controls
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Get unique sources for source dropdown
  const uniqueSources = Array.from(new Set(transactions.map(t => t.source).filter(Boolean)));

  // Loading transactions
  useEffect(() => {
    let isMounted = true;
    
    const fetchTransactions = async () => {
      setLoading(true);
      setError(null);
      try {
        // Update API with pagination
        const response = await fetch(
          `http://localhost:8000/transactions/?page=${currentPage}&pageSize=${pageSize}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
              "Content-Type": "application/json"
            },
          },
        );

        if (!response.ok) {
          throw new Error("Failed to fetch transactions.");
        }

        const data = await response.json();
        // Type assertion is safe here because backend returns raw transaction objects
        const normalized = (data.transactions || data).map((t: BackendTransaction) => ({
          ...t,
          debit: t.type === "debit" ? t.amount : 0,
          credit: t.type === "credit" ? t.amount : 0,
        }));
        if (isMounted) {
          setTransactions(normalized);
          setFilteredTransactions(normalized);
          setTotal(data.total || normalized.length);
          onTransactionsChange(normalized);
        }
      } catch (err: unknown) {
        if (isMounted) {
          if (err instanceof TypeError && err.message.includes('fetch')) {
            setError("Network error: Unable to connect to server. Please check if the backend is running.");
          } else {
            setError(err instanceof Error ? err.message : "An unknown error occurred.");
          }
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchTransactions();

    return () => {
      isMounted = false;
    };
  }, [currentPage, pageSize, onTransactionsChange]);

  // Add filter apply handler
  const handleApplyFilter = () => {
    setAppliedFilters({
      startDate,
      endDate,
      minDebit,
      maxDebit,
      minCredit,
      maxCredit,
      source,
    });
  };

  const handleResetFilter = () => {
    setStartDate('');
    setEndDate('');
    setMinDebit('');
    setMaxDebit('');
    setMinCredit('');
    setMaxCredit('');
    setSource('');
    setAppliedFilters({
      startDate: '',
      endDate: '',
      minDebit: '',
      maxDebit: '',
      minCredit: '',
      maxCredit: '',
      source: '',
    });
  };

  // Filter transactions only when filters are applied
  useEffect(() => {
    let temp = [...transactions];
    if (appliedFilters.startDate) {
      temp = temp.filter((item) =>
        new Date(item.date) >= new Date(appliedFilters.startDate)
      );
    }
    if (appliedFilters.endDate) {
      temp = temp.filter((item) =>
        new Date(item.date) <= new Date(appliedFilters.endDate)
      );
    }
    if (appliedFilters.minDebit) {
      temp = temp.filter((item) => item.debit >= parseFloat(appliedFilters.minDebit));
    }
    if (appliedFilters.maxDebit) {
      temp = temp.filter((item) => item.debit <= parseFloat(appliedFilters.maxDebit));
    }
    if (appliedFilters.minCredit) {
      temp = temp.filter((item) => item.credit >= parseFloat(appliedFilters.minCredit));
    }
    if (appliedFilters.maxCredit) {
      temp = temp.filter((item) => item.credit <= parseFloat(appliedFilters.maxCredit));
    }
    if (appliedFilters.source) {
      temp = temp.filter((item) => item.source === appliedFilters.source);
    }
    setFilteredTransactions(temp);
  }, [appliedFilters, transactions]);

  // Export functionality
  const exportToCSV = () => {
    const headers = ['ID', 'Date', 'Description', 'Debit', 'Credit', 'Status'];
    const csvContent = [
      headers.join(','),
      ...filteredTransactions.map(t => [
        t.id,
        t.date,
        `"${t.description}"`,
        t.debit || 0,
        t.credit || 0,
        t.status
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const exportToJSON = () => {
    const jsonContent = JSON.stringify(filteredTransactions, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  if (loading) return <div>Loading transactions...</div>;
  if (error) return <div>Error fetching transactions: {error}</div>;

  return (
    <div>
      {/* Filter controls */}
      <div className="bg-gray-100 p-4 rounded-md shadow-md mb-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium">Filters</h3>
          <div className="flex space-x-2">
            <button
              onClick={exportToCSV}
              className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm"
            >
              Export CSV
            </button>
            <button
              onClick={exportToJSON}
              className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm"
            >
              Export JSON
            </button>
          </div>
        </div>
        {/* Neat filter layout: 4 per row, 3 rows */}
        <div className="grid grid-cols-1 gap-4">
          {/* First row: Date, Source, Comments */}
          <div className="grid grid-cols-4 gap-4">
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Start Date</label>
              <input
                aria-label="Start Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="p-2 rounded border"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">End Date</label>
              <input
                aria-label="End Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="p-2 rounded border"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Source</label>
              <select
                aria-label="Source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="p-2 rounded border"
              >
                <option value="">All Sources</option>
                {uniqueSources.map(src => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
            </div>
          </div>
          {/* Second row: Min/Max Debit, Min/Max Credit */}
          <div className="grid grid-cols-4 gap-4">
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Min Debit</label>
              <input
                aria-label="Min Debit"
                type="number"
                placeholder="Min Debit"
                value={minDebit}
                onChange={(e) => setMinDebit(e.target.value)}
                className="p-2 rounded border"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Max Debit</label>
              <input
                aria-label="Max Debit"
                type="number"
                placeholder="Max Debit"
                value={maxDebit}
                onChange={(e) => setMaxDebit(e.target.value)}
                className="p-2 rounded border"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Min Credit</label>
              <input
                aria-label="Min Credit"
                type="number"
                placeholder="Min Credit"
                value={minCredit}
                onChange={(e) => setMinCredit(e.target.value)}
                className="p-2 rounded border"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-sm font-medium mb-1">Max Credit</label>
              <input
                aria-label="Max Credit"
                type="number"
                placeholder="Max Credit"
                value={maxCredit}
                onChange={(e) => setMaxCredit(e.target.value)}
                className="p-2 rounded border"
              />
            </div>
          </div>
          {/* Third row: Buttons centered */}
          <div className="flex justify-center gap-4 mt-2">
            <button
              onClick={handleApplyFilter}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded"
            >
              Apply Filter
            </button>
            <button
              onClick={handleResetFilter}
              className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-2 rounded"
            >
              Reset Filter
            </button>
          </div>
        </div>
      </div>

      {/* Show no transactions found if filteredTransactions is empty */}
      {(!Array.isArray(filteredTransactions) || filteredTransactions.length === 0) ? (
        <div className="text-center text-gray-500 py-8">No transactions found</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-4 py-2 border-b text-left">Transaction ID</th>
                <th className="px-4 py-2 border-b text-left">Date</th>
                <th className="px-4 py-2 border-b text-left">Description</th>
                <th className="px-4 py-2 border-b text-right">Debit</th>
                <th className="px-4 py-2 border-b text-right">Credit</th>
                <th className="px-4 py-2 border-b text-left">Source</th>
                <th className="px-4 py-2 border-b text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {(Array.isArray(filteredTransactions) ? filteredTransactions : []).map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 border-b">{item.id}</td>
                  <td className="px-4 py-2 border-b">{new Date(item.date).toLocaleDateString()}</td>
                  <td className="px-4 py-2 border-b">{item.description}</td>
                  <td className="px-4 py-2 border-b text-right">${(item.debit || 0).toFixed(2)}</td>
                  <td className="px-4 py-2 border-b text-right">${(item.credit || 0).toFixed(2)}</td>
                  <td className="px-4 py-2 border-b">{item.source || '-'}</td>
                  <td className="px-4 py-2 border-b text-center">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      item.status === 'matched' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination controls */}
      <div className="flex justify-between items-center mt-4">
        <div className="text-sm text-gray-600">
          Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, total)} of {total} transactions
        </div>
        <div className="flex items-center space-x-2">
        <button
          disabled={currentPage === 1}
          onClick={() => setCurrentPage((prev) => prev - 1)} 
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed">
          Previous
        </button>
          <span className="px-4 py-2 bg-blue-500 text-white rounded">
            Page {currentPage}
          </span>
        <button
          disabled={(currentPage * pageSize) >= total}
          onClick={() => setCurrentPage((prev) => prev + 1)} 
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed">
          Next
        </button>
        </div>
      </div>
    </div>
  );
}

export default ReconciliationTable;
