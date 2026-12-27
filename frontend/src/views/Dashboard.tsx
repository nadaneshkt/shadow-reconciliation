import { useEffect, useState, useCallback, useMemo } from "react";
import { useAuthContext } from "../context/useAuthContext";
import { useNavigate } from "react-router-dom";


import TransactionsChart from "../components/Dashboard/TransactionsChart";
import ReconciliationTable from "../components/Dashboard/ReconciliationTable";
import CSVUploadModal from "../components/Dashboard/CSVUploadModal";
import SettingsPanel from "../components/Dashboard/SettingsPanel";
import SmartMatchPanel from "../components/Dashboard/SmartMatchPanel";
import EnhancedAnalytics from "../components/Dashboard/EnhancedAnalytics";
import Sidebar from "../components/Dashboard/Sidebar";
import CommentsPanel from "../components/Dashboard/CommentsPanel";
import AuditLogPanel from "../components/Dashboard/AuditLogPanel";

interface Comment {
  id: string;
  transaction_id: string;
  comment: string;
  tag?: string | null;
  resolved: boolean;
  created_at: string;
}

interface TransactionRead {
  id: string;
  user_id: string;
  date: string;
  amount: number;
  currency: string;
  description: string;
  type: string;
  reference?: string;
  source?: string;
}

interface TransactionPair {
  a: TransactionRead;
  b: TransactionRead;
}

interface FuzzyMatchGroup {
  pair: TransactionPair;
  reason: string;
}

interface BatchMatch {
  batch_transaction: TransactionRead;
  component_transactions: TransactionRead[];
  gross_amount: number;
  estimated_deductions: number;
  deduction_pct: number;
  variance: number;
  match_reason: string;
}

interface ReconciliationResult {
  exact_matches: TransactionPair[];
  fuzzy_matches: FuzzyMatchGroup[];
  batch_matches: BatchMatch[];
  unmatched_a: TransactionRead[];
  unmatched_b: TransactionRead[];
  duplicates_a: TransactionRead[];
  duplicates_b: TransactionRead[];
  settings_used?: Record<string, unknown>;
}

interface SavedMismatch {
  id: string;
  transaction_id: string;
  type: string;
  resolved: boolean;
}

interface SavedReconciliationRun extends ReconciliationResult {
  id: string;
  user_id: string;
  run_timestamp: string;
  mismatches: SavedMismatch[];
}

interface Transaction {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  status: string;
  comments?: Comment[];
  source?: string;
}

interface ReconSettings {
  amount_tolerance: number | "";
  date_tolerance_days: number | "";
  ignore_case_in_reference: boolean;
}

function Dashboard() {
  // Transactions state to track data from table
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCSVModalOpen, setIsCSVModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'reconciliation' | 'smart-match' | 'analytics' | 'audit' | 'settings'>('overview');

  // Add state for source selection
  const [sourceA, setSourceA] = useState<string>('');
  const [sourceB, setSourceB] = useState<string>('');

  const { isAuthenticated } = useAuthContext();

  const navigate = useNavigate();

  // State for reconciliation result
  const [reconResult, setReconResult] = useState<ReconciliationResult | null>(null);
  const [reconLoading, setReconLoading] = useState(false);
  const [reconError, setReconError] = useState<string | null>(null);
  const [savedRun, setSavedRun] = useState<SavedReconciliationRun | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState<Record<string, string>>({});
  const [resolvingMismatchId, setResolvingMismatchId] = useState<string | null>(null);
  const [exportLoading, setExportLoading] = useState(false);

  // Add resultTabs and reconciliation tab state at the top level of Dashboard
  const resultTabs = useMemo(() => [
    { id: 'exact', label: 'Exact Matches', key: 'exact_matches' },
    { id: 'fuzzy', label: 'Fuzzy Matches', key: 'fuzzy_matches' },
    { id: 'batch', label: 'Batch (1:Many)', key: 'batch_matches' },
    { id: 'unmatched_a', label: 'Unmatched A', key: 'unmatched_a' },
    { id: 'unmatched_b', label: 'Unmatched B', key: 'unmatched_b' },
    { id: 'duplicates_a', label: 'Duplicates A', key: 'duplicates_a' },
    { id: 'duplicates_b', label: 'Duplicates B', key: 'duplicates_b' },
  ], []);
  const [activeResultTab, setActiveResultTab] = useState('exact');
  // Find first tab with results when reconResult changes
  useEffect(() => {
    if (reconResult) {
      const firstWithResults = resultTabs.find(tab => {
        const arr = (reconResult as ReconciliationResult)[tab.key as keyof ReconciliationResult];
        return Array.isArray(arr) && arr.length > 0;
      });
      setActiveResultTab(firstWithResults ? firstWithResults.id : resultTabs[0].id);
    }
  }, [reconResult, resultTabs]);

  const mismatchTransactions = useMemo(() => {
    const map = new Map<string, TransactionRead>();
    if (savedRun) {
      [...savedRun.unmatched_a, ...savedRun.unmatched_b].forEach((transaction) => {
        map.set(transaction.id, transaction);
      });
    }
    return map;
  }, [savedRun]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, navigate]);

  // Memoized callback to prevent unnecessary re-renders
  const handleTransactionsChange = useCallback((list: Transaction[]) => {
    setTransactions(list);
  }, []);

  // Handle CSV upload success
  const handleCSVUploadSuccess = useCallback(() => {
    // Refresh the transactions table
    // This will trigger a re-fetch in ReconciliationTable
    window.location.reload();
  }, []);

  // Handle smart match updates
  const handleSmartMatchUpdate = useCallback(() => {
    // Refresh transactions to reflect any matches
    window.location.reload();
  }, []);

  // Convert transactions to chart format
  const chartTransactions = transactions?.map((t) => ({
    ...t,
    comments: t.comments?.map((c) => c.comment) || []
  })) || [];

  // Get unique sources for dropdowns (move outside switch)
  const uniqueSources = Array.from(new Set(transactions.map(t => t.source).filter(Boolean)));

  // Delete all transactions handler
  const handleDeleteAllTransactions = async () => {
    if (!window.confirm("Are you sure you want to delete ALL your transactions? This cannot be undone.")) return;
    try {
      const response = await fetch("http://localhost:8000/transactions/", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      if (!response.ok) {
        const data = await response.json();
        alert(data.detail || "Failed to delete transactions.");
        return;
      }
      alert("All your transactions have been deleted.");
      window.location.reload();
    } catch (err) {
      alert("Error deleting transactions: " + err);
    }
  };

  // Add at the top of Dashboard function:
  const [reconSettings, setReconSettings] = useState<ReconSettings>({
    amount_tolerance: 0,
    date_tolerance_days: 0,
    ignore_case_in_reference: false,
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Fetch reconciliation settings on mount (only for reconciliation tab)
  useEffect(() => {
    if (activeTab !== 'reconciliation') return;
    setSettingsLoading(true);
    setSettingsError(null);
    setSettingsSaved(false);
    fetch('http://localhost:8000/settings/reconciliation', {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('No settings found');
        return res.json();
      })
      .then((data) => {
        setReconSettings({
          amount_tolerance: typeof data.amount_tolerance === 'number' ? data.amount_tolerance : 0,
          date_tolerance_days: typeof data.date_tolerance_days === 'number' ? data.date_tolerance_days : 0,
          ignore_case_in_reference: !!data.ignore_case_in_reference,
        });
      })
      .catch(() => {
        // No settings found, use defaults
        setReconSettings({ amount_tolerance: 0, date_tolerance_days: 0, ignore_case_in_reference: false });
      })
      .finally(() => setSettingsLoading(false));
  }, [activeTab]);

  // Save settings handler
  const handleSaveSettings = async () => {
    setSettingsLoading(true);
    setSettingsError(null);
    setSettingsSaved(false);
    // Validation: don't allow empty values
    if (reconSettings.amount_tolerance === "" || reconSettings.date_tolerance_days === "") {
      setSettingsError("Amount Tolerance and Date Tolerance (days) cannot be empty.");
      setSettingsLoading(false);
      return;
    }
    // Prepare payload, converting to numbers
    const payload = {
      ...reconSettings,
      amount_tolerance: Number(reconSettings.amount_tolerance),
      date_tolerance_days: Number(reconSettings.date_tolerance_days),
    };
    // Try PATCH first, if 404 then POST
    const patch = await fetch('http://localhost:8000/settings/reconciliation', {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (patch.ok) {
      setSettingsSaved(true);
      setSettingsLoading(false);
      return;
    }
    if (patch.status === 404) {
      // Try POST
      const post = await fetch('http://localhost:8000/settings/reconciliation', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (post.ok) {
        setSettingsSaved(true);
        setSettingsLoading(false);
        return;
      } else {
        setSettingsError('Failed to save settings.');
        setSettingsLoading(false);
        return;
      }
    }
    setSettingsError('Failed to save settings.');
    setSettingsLoading(false);
  };

  // Handler for reconciliation
  const handleReconcile = async () => {
    if (!sourceA || !sourceB) {
      alert("Please select both Source A and Source B.");
      return;
    }
    setReconLoading(true);
    setReconError(null);
    setReconResult(null);
    setSavedRun(null);
    setSaveError(null);
    setResolveNotes({});
    try {
      const response = await fetch("http://localhost:8000/reconcile/preview", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ source_a: sourceA, source_b: sourceB })
      });
      if (!response.ok) {
        const data = await response.json();
        setReconError(data.detail || "Failed to reconcile.");
        setReconLoading(false);
        return;
      }
      const result = await response.json();
      setReconResult(result);
    } catch (err) {
      setReconError("Error: " + err);
    } finally {
      setReconLoading(false);
    }
  };

  const handleSaveRun = async () => {
    if (!sourceA || !sourceB) {
      setSaveError("Please select both Source A and Source B.");
      return;
    }

    setSaveLoading(true);
    setSaveError(null);
    try {
      const response = await fetch("http://localhost:8000/reconcile/", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ source_a: sourceA, source_b: sourceB })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const detail = typeof data.detail === "string" ? data.detail : "Failed to save reconciliation run.";
        throw new Error(detail);
      }

      const saved = (await response.json()) as SavedReconciliationRun;
      setSavedRun(saved);
      setReconResult(saved);
      setResolveNotes({});
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "An unknown error occurred.");
    } finally {
      setSaveLoading(false);
    }
  };

  const handleResolveMismatch = async (mismatchId: string) => {
    setResolvingMismatchId(mismatchId);
    setSaveError(null);
    try {
      const response = await fetch(
        `http://localhost:8000/api/mismatches/${mismatchId}/resolve`,
        {
          method: "PATCH",
          headers: {
            "Authorization": `Bearer ${localStorage.getItem("token")}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ resolution_notes: resolveNotes[mismatchId] || null })
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const detail = typeof data.detail === "string" ? data.detail : "Failed to resolve mismatch.";
        throw new Error(detail);
      }

      setSavedRun((prev) => prev ? {
        ...prev,
        mismatches: prev.mismatches.map((mismatch) =>
          mismatch.id === mismatchId ? { ...mismatch, resolved: true } : mismatch
        )
      } : prev);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "An unknown error occurred.");
    } finally {
      setResolvingMismatchId(null);
    }
  };

  const handleExportReconciliation = async () => {
    if (!sourceA || !sourceB) {
      setSaveError("Please select both Source A and Source B before exporting.");
      return;
    }

    setExportLoading(true);
    setSaveError(null);
    try {
      const params = new URLSearchParams({
        format: "csv",
        source_a: sourceA,
        source_b: sourceB,
      });
      const response = await fetch(
        `http://localhost:8000/export/reconciliation?${params.toString()}`,
        {
          headers: {
            "Authorization": `Bearer ${localStorage.getItem("token")}`
          }
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const detail = typeof data.detail === "string" ? data.detail : "Failed to export reconciliation.";
        throw new Error(detail);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `reconciliation-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "An unknown error occurred.");
    } finally {
      setExportLoading(false);
    }
  };

  function renderResultTable(tabId: string) {
    if (!reconResult) return null;
    if (tabId === 'exact') {
      const matches = reconResult.exact_matches || [];
      if (!matches.length) return <div className="text-center text-gray-500 py-8">No results found</div>;
      return (
        <div className="overflow-x-auto">
          <table className="min-w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th colSpan={6} className="px-4 py-2 border-b text-center">Source A</th>
                <th colSpan={6} className="px-4 py-2 border-b text-center">Source B</th>
              </tr>
              <tr className="bg-gray-50">
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((pair, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border-b">{pair.a.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(pair.a.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{pair.a.description}</td>
                  <td className="px-2 py-1 border-b">{pair.a.amount}</td>
                  <td className="px-2 py-1 border-b">{pair.a.currency}</td>
                  <td className="px-2 py-1 border-b">{pair.a.source}</td>
                  <td className="px-2 py-1 border-b">{pair.b.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(pair.b.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{pair.b.description}</td>
                  <td className="px-2 py-1 border-b">{pair.b.amount}</td>
                  <td className="px-2 py-1 border-b">{pair.b.currency}</td>
                  <td className="px-2 py-1 border-b">{pair.b.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (tabId === 'fuzzy') {
      const matches = reconResult.fuzzy_matches || [];
      if (!matches.length) return <div className="text-center text-gray-500 py-8">No results found</div>;
      return (
        <div className="overflow-x-auto">
          <table className="min-w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th colSpan={6} className="px-4 py-2 border-b text-center">Source A</th>
                <th colSpan={6} className="px-4 py-2 border-b text-center">Source B</th>
                <th className="px-2 py-1 border-b">Reason</th>
              </tr>
              <tr className="bg-gray-50">
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
                <th className="px-2 py-1 border-b">Reason</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((group, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border-b">{group.pair.a.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(group.pair.a.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{group.pair.a.description}</td>
                  <td className="px-2 py-1 border-b">{group.pair.a.amount}</td>
                  <td className="px-2 py-1 border-b">{group.pair.a.currency}</td>
                  <td className="px-2 py-1 border-b">{group.pair.a.source}</td>
                  <td className="px-2 py-1 border-b">{group.pair.b.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(group.pair.b.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{group.pair.b.description}</td>
                  <td className="px-2 py-1 border-b">{group.pair.b.amount}</td>
                  <td className="px-2 py-1 border-b">{group.pair.b.currency}</td>
                  <td className="px-2 py-1 border-b">{group.pair.b.source}</td>
                  <td className="px-2 py-1 border-b">{group.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (tabId === 'unmatched_a') {
      const unmatched = reconResult.unmatched_a || [];
      if (!unmatched.length) return <div className="text-center text-gray-500 py-8">No results found</div>;
      return (
        <div className="overflow-x-auto">
          <table className="min-w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
              </tr>
            </thead>
            <tbody>
              {unmatched.map((t, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border-b">{t.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(t.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{t.description}</td>
                  <td className="px-2 py-1 border-b">{t.amount}</td>
                  <td className="px-2 py-1 border-b">{t.currency}</td>
                  <td className="px-2 py-1 border-b">{t.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (tabId === 'unmatched_b') {
      const unmatched = reconResult.unmatched_b || [];
      if (!unmatched.length) return <div className="text-center text-gray-500 py-8">No results found</div>;
      return (
        <div className="overflow-x-auto">
          <table className="min-w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
              </tr>
            </thead>
            <tbody>
              {unmatched.map((t, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border-b">{t.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(t.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{t.description}</td>
                  <td className="px-2 py-1 border-b">{t.amount}</td>
                  <td className="px-2 py-1 border-b">{t.currency}</td>
                  <td className="px-2 py-1 border-b">{t.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (tabId === 'duplicates_a') {
      const dups = reconResult.duplicates_a || [];
      if (!dups.length) return <div className="text-center text-gray-500 py-8">No results found</div>;
      return (
        <div className="overflow-x-auto">
          <table className="min-w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
              </tr>
            </thead>
            <tbody>
              {dups.map((t, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border-b">{t.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(t.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{t.description}</td>
                  <td className="px-2 py-1 border-b">{t.amount}</td>
                  <td className="px-2 py-1 border-b">{t.currency}</td>
                  <td className="px-2 py-1 border-b">{t.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (tabId === 'duplicates_b') {
      const dups = reconResult.duplicates_b || [];
      if (!dups.length) return <div className="text-center text-gray-500 py-8">No results found</div>;
      return (
        <div className="overflow-x-auto">
          <table className="min-w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-2 py-1 border-b">ID</th>
                <th className="px-2 py-1 border-b">Date</th>
                <th className="px-2 py-1 border-b">Description</th>
                <th className="px-2 py-1 border-b">Amount</th>
                <th className="px-2 py-1 border-b">Currency</th>
                <th className="px-2 py-1 border-b">Source</th>
              </tr>
            </thead>
            <tbody>
              {dups.map((t, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border-b">{t.id}</td>
                  <td className="px-2 py-1 border-b">{new Date(t.date).toLocaleDateString()}</td>
                  <td className="px-2 py-1 border-b">{t.description}</td>
                  <td className="px-2 py-1 border-b">{t.amount}</td>
                  <td className="px-2 py-1 border-b">{t.currency}</td>
                  <td className="px-2 py-1 border-b">{t.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (tabId === 'batch') {
      const batchMatches = reconResult.batch_matches || [];
      if (!batchMatches.length) return <div className="text-center text-gray-500 py-8">No 1:many batch matches found</div>;
      return (
        <div className="space-y-6">
          {batchMatches.map((batch, idx) => (
            <div key={idx} className="border border-gray-300 rounded-lg overflow-hidden">
              <div className="bg-gray-100 px-4 py-3 border-b">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-gray-900">Batch Match #{idx + 1}</span>
                    <span className="px-2 py-1 rounded bg-blue-100 text-blue-800 text-xs font-medium">
                      {batch.match_reason}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-700">
                    <span><span className="font-medium">Gross Sum:</span> {batch.gross_amount.toFixed(2)} {batch.component_transactions[0]?.currency || ''}</span>
                    <span><span className="font-medium">Est. Deductions:</span> {batch.estimated_deductions.toFixed(2)} ({batch.deduction_pct.toFixed(2)}%)</span>
                    <span><span className="font-medium">Variance:</span> {batch.variance.toFixed(2)}</span>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <div className="mb-4">
                  <h4 className="font-medium text-gray-900 mb-2">Bank / Payout Transaction (Source B)</h4>
                  <div className="bg-white border rounded p-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                      <div><span className="text-gray-500">ID:</span> {batch.batch_transaction.id}</div>
                      <div><span className="text-gray-500">Date:</span> {new Date(batch.batch_transaction.date).toLocaleDateString()}</div>
                      <div><span className="text-gray-500">Amount:</span> {batch.batch_transaction.amount}</div>
                      <div><span className="text-gray-500">Reference:</span> {batch.batch_transaction.reference || '—'}</div>
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Component Orders / Invoices (Source A) — {batch.component_transactions.length} items</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full border border-gray-300">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-2 py-1 border-b">ID</th>
                          <th className="px-2 py-1 border-b">Date</th>
                          <th className="px-2 py-1 border-b">Description</th>
                          <th className="px-2 py-1 border-b">Amount</th>
                          <th className="px-2 py-1 border-b">Currency</th>
                          <th className="px-2 py-1 border-b">Source</th>
                          <th className="px-2 py-1 border-b">Reference</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batch.component_transactions.map((t, i) => (
                          <tr key={i} className="hover:bg-gray-50">
                            <td className="px-2 py-1 border-b">{t.id}</td>
                            <td className="px-2 py-1 border-b">{new Date(t.date).toLocaleDateString()}</td>
                            <td className="px-2 py-1 border-b">{t.description}</td>
                            <td className="px-2 py-1 border-b">{t.amount}</td>
                            <td className="px-2 py-1 border-b">{t.currency}</td>
                            <td className="px-2 py-1 border-b">{t.source}</td>
                            <td className="px-2 py-1 border-b">{t.reference || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }
    return null;
  }

  const [overviewRightTab, setOverviewRightTab] = useState<'chart' | 'activity' | 'sources'>('chart');
  const recentActivity = transactions?.slice(0, 20) || [];
  const matchedCount = transactions.filter((t) => t.status === "matched").length;
  const unmatchedCount = transactions.filter((t) => t.status === "unmatched").length;

  const OverviewRightCards = () => (
    <div className="flex flex-col gap-4 h-full min-w-[220px] max-w-[260px] w-full">
      {/* Tab Switcher Card: Transaction Overview */}
      <div
        className={`rounded-[30px] shadow-md p-0 flex flex-col transition-all duration-200 hover:scale-105 hover:bg-black hover:text-white ${overviewRightTab === 'chart' ? 'ring-2 ring-gray-900 bg-gray-900' : 'bg-white'} min-h-[100px] max-h-[100px]`}
        style={{ overflow: 'hidden' }}
        onClick={() => setOverviewRightTab('chart')}
      >
        <button className={`w-full h-full flex flex-col items-start justify-center p-4 cursor-pointer rounded-2xl transition-colors ${overviewRightTab === 'chart' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}> 
          <span className="text-base font-normal mb-1">Transaction Overview</span>
          <span className={`text-xs ${overviewRightTab === 'chart' ? 'text-gray-200' : 'text-gray-500'}`}>Reconciliation Trends</span>
        </button>
      </div>
      {/* Recent Activity Card */}
      <div
        className={`rounded-[30px] shadow-md p-0 flex flex-col transition-all duration-200 hover:scale-105 hover:bg-black hover:text-white ${overviewRightTab === 'activity' ? 'ring-2 ring-gray-900 bg-gray-900' : 'bg-white'} min-h-[100px] max-h-[100px]`}
        style={{ overflow: 'hidden' }}
        onClick={() => setOverviewRightTab('activity')}
      >
        <button className={`w-full h-full flex flex-col items-start justify-center p-4 cursor-pointer rounded-2xl transition-colors ${overviewRightTab === 'activity' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}>
          <span className="text-base font-normal mb-1">Recent Activity</span>
          <span className={`text-xs ${overviewRightTab === 'activity' ? 'text-gray-200' : 'text-gray-500'}`}>Latest transactions</span>
        </button>
      </div>
      {/* Top Sources Card */}
      <div
        className={`rounded-[30px] shadow-md p-0 flex flex-col transition-all duration-200 hover:scale-105 hover:bg-black hover:text-white ${overviewRightTab === 'sources' ? 'ring-2 ring-gray-900 bg-gray-900' : 'bg-white'} min-h-[100px] max-h-[100px]`}
        style={{ overflow: 'hidden' }}
        onClick={() => setOverviewRightTab('sources')}
      >
        <button className={`w-full h-full flex flex-col items-start justify-center p-4 cursor-pointer rounded-2xl transition-colors ${overviewRightTab === 'sources' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}>
          <span className="text-base font-normal mb-1">Top Sources</span>
          <span className={`text-xs ${overviewRightTab === 'sources' ? 'text-gray-200' : 'text-gray-700'}`}>Coming soon</span>
        </button>
      </div>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-full">
            {/* Left: Main content */}
            <div className="col-span-2 flex flex-col gap-4">
              {/* Quick Demo Tip — shown only when no transactions have been uploaded yet */}
              {transactions.length === 0 && (
                <div className="bg-blue-50 border border-blue-300 rounded-xl px-5 py-4 flex items-start gap-3">
                  <span className="text-2xl select-none">💡</span>
                  <div>
                    <p className="font-semibold text-blue-800 mb-1">Quick Demo Tip</p>
                    <p className="text-sm text-blue-700">
                      Upload <code className="bg-blue-100 px-1 rounded">orders</code> and{" "}
                      <code className="bg-blue-100 px-1 rounded">bank</code> CSVs from{" "}
                      <code className="bg-blue-100 px-1 rounded">backend/tests/data/</code> to preview
                      1:1 exact/fuzzy matching <strong>and</strong> 1:many batch matching with fee deduction breakdown.
                    </p>
                  </div>
                </div>
              )}
              {/* Summary cards row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-2">
                <div className="rounded-2xl bg-gradient-to-tr from-purple-50 to-purple-200 p-4 shadow-md flex flex-col items-start">
                  <span className="text-gray-700 text-base font-semibold mb-1">Total Transactions</span>
                  <span className="text-2xl font-bold text-gray-900">{transactions.length}</span>
                  <span className="text-xs text-gray-500 mt-1">+{transactions.length - 30} last day</span>
                </div>
                <div className="rounded-2xl bg-gradient-to-tr from-cyan-50 to-cyan-200 p-4 shadow-md flex flex-col items-start">
                  <span className="text-gray-700 text-base font-semibold mb-1">Matched Transactions</span>
                  <span className="text-2xl font-bold text-gray-900">{matchedCount}</span>
                  <span className="text-xs text-gray-500 mt-1">+1 last day</span>
                </div>
                <div className="rounded-2xl bg-gradient-to-tr from-gray-50 to-gray-200 p-4 shadow-md flex flex-col items-start">
                  <span className="text-gray-700 text-base font-semibold mb-1">Unmatched Transactions</span>
                  <span className="text-2xl font-bold text-gray-900">{unmatchedCount}</span>
                  <span className="text-xs text-gray-500 mt-1">+1 last day</span>
                </div>
              </div>
              {/* Main card area: chart or recent activity, depending on right card selection */}
              <div className="flex flex-col h-[50px]">
                {overviewRightTab === 'chart' ? (
                  <div className="bg-white rounded-2xl  p-4  flex flex-col justify-center">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Reconciliation Trends</h3>
                    <div className="flex-1 min-h-[290px] h-[290px]">
                      <TransactionsChart data={chartTransactions} />
                    </div>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl shadow-md p-4 min-h-[360px] flex flex-col">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Recent Activity</h3>
                    <div className="flex-1 overflow-y-auto">
                      {recentActivity.length === 0 ? (
                        <div className="text-gray-500 text-center py-4">No recent activity</div>
                      ) : (
                        <ul className="space-y-2">
                          {recentActivity.map((transaction) => (
                            <li key={transaction.id} className="flex justify-between items-center p-2 bg-gray-50 rounded-xl">
                              <div>
                                <p className="font-medium text-sm">{transaction.description}</p>
                                <p className="text-xs text-gray-600">
                                  {new Date(transaction.date).toLocaleDateString()} • ${(Number(transaction.debit) || 0).toFixed(2)}
                                </p>
                              </div>
                              <span className={`flex-row px-2 py-1 rounded text-xs font-medium ${
                                transaction.status === 'matched'
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {transaction.status}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            {/* Right: Card group */}
            <div className="flex flex-col h-full">
              <OverviewRightCards />
            </div>
          </div>
        );

      case 'transactions':
        return (
          <div className="space-y-6">
            {/* Transactions table only */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Transaction Reconciliation</h2>
              <ReconciliationTable onTransactionsChange={handleTransactionsChange} />
            </div>
          </div>
        );

      case 'reconciliation':
        return (
          <div className="space-y-6">
            {/* Settings form */}
            <div className="bg-white rounded shadow p-4 mb-4 max-w-xl">
              <h3 className="text-lg font-semibold mb-2">Reconciliation Settings (Fuzzy Match)</h3>
              <div className="flex flex-col gap-4">
                <div>
                  <label htmlFor="amount-tol" className="block text-sm font-medium text-gray-700">Amount Tolerance</label>
                  <input
                    id="amount-tol"
                    type="number"
                    step="0.01"
                    value={reconSettings.amount_tolerance === "" ? "" : reconSettings.amount_tolerance}
                    onChange={e => {
                      const val = e.target.value;
                      setReconSettings(s => ({ ...s, amount_tolerance: val === "" ? "" : parseFloat(val) }));
                    }}
                    className="mt-1 p-2 border rounded w-full"
                    min={0}
                  />
                </div>
                <div>
                  <label htmlFor="date-tol" className="block text-sm font-medium text-gray-700">Date Tolerance (days)</label>
                  <input
                    id="date-tol"
                    type="number"
                    value={reconSettings.date_tolerance_days === "" ? "" : reconSettings.date_tolerance_days}
                    onChange={e => {
                      const val = e.target.value;
                      setReconSettings(s => ({ ...s, date_tolerance_days: val === "" ? "" : parseInt(val) }));
                    }}
                    className="mt-1 p-2 border rounded w-full"
                    min={0}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="ignore-case"
                    type="checkbox"
                    checked={reconSettings.ignore_case_in_reference}
                    onChange={e => setReconSettings(s => ({ ...s, ignore_case_in_reference: e.target.checked }))}
                    className="h-4 w-4"
                  />
                  <label htmlFor="ignore-case" className="text-sm text-gray-700">Ignore Case in Reference</label>
                </div>
                <button
                  onClick={handleSaveSettings}
                  disabled={settingsLoading}
                  className={`px-4 py-2 rounded text-white font-semibold transition-colors ${settingsLoading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'}`}
                >
                  {settingsLoading ? 'Saving...' : 'Save Settings'}
                </button>
                {settingsSaved && <div className="text-green-600">Settings saved!</div>}
                {settingsError && <div className="text-red-600">{settingsError}</div>}
              </div>
            </div>
            {/* Source selection controls */}
            <div className="flex space-x-4 mb-4">
              <div>
                <label htmlFor="source-a" className="block text-sm font-medium text-gray-700 mb-1">Source A</label>
                <select
                  id="source-a"
                  value={sourceA}
                  onChange={e => setSourceA(e.target.value)}
                  className="p-2 border rounded"
                >
                  <option value="">Select Source A</option>
                  {uniqueSources.map(src => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="source-b" className="block text-sm font-medium text-gray-700 mb-1">Source B</label>
                <select
                  id="source-b"
                  value={sourceB}
                  onChange={e => setSourceB(e.target.value)}
                  className="p-2 border rounded"
                >
                  <option value="">Select Source B</option>
                  {uniqueSources.map(src => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              </div>
            </div>
            {/* Reconcile / save / export controls */}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <button
                onClick={handleReconcile}
                disabled={!sourceA || !sourceB || reconLoading}
                className={`px-6 py-2 rounded text-white font-semibold transition-colors ${reconLoading ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700'}`}
              >
                {reconLoading ? 'Reconciling...' : 'Reconcile'}
              </button>
              <button
                onClick={handleSaveRun}
                disabled={!sourceA || !sourceB || saveLoading}
                className={`px-6 py-2 rounded text-white font-semibold transition-colors ${saveLoading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'}`}
              >
                {saveLoading ? 'Saving...' : 'Save Run & Create Mismatches'}
              </button>
              <button
                onClick={handleExportReconciliation}
                disabled={!sourceA || !sourceB || exportLoading}
                className={`px-6 py-2 rounded text-white font-semibold transition-colors ${exportLoading ? 'bg-gray-400' : 'bg-purple-600 hover:bg-purple-700'}`}
              >
                {exportLoading ? 'Exporting...' : 'Export Reconciliation CSV'}
              </button>
            </div>
            {reconError && <div className="text-red-600 mb-2">{reconError}</div>}
            {saveError && <div className="text-red-600 mb-2">{saveError}</div>}
            {/* Reconciliation result summary */}
            {reconResult && (
              <>
                <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-4">
                  <h3 className="text-lg font-semibold mb-2">Reconciliation Summary</h3>
                  <ul className="list-disc pl-6">
                    <li>Exact Matches: {reconResult.exact_matches?.length ?? 0}</li>
                    <li>Fuzzy Matches: {reconResult.fuzzy_matches?.length ?? 0}</li>
                    <li>Unmatched A: {reconResult.unmatched_a?.length ?? 0}</li>
                    <li>Unmatched B: {reconResult.unmatched_b?.length ?? 0}</li>
                    <li>Duplicates A: {reconResult.duplicates_a?.length ?? 0}</li>
                    <li>Duplicates B: {reconResult.duplicates_b?.length ?? 0}</li>
                  </ul>
                </div>
                {/* Result Tabs */}
                <div className="mb-4">
                  <div className="border-b border-gray-200 mb-2">
                    <nav className="-mb-px flex space-x-8">
                      {resultTabs.map(tab => (
                        <button
                          key={tab.id}
                          onClick={() => setActiveResultTab(tab.id)}
                          className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                            activeResultTab === tab.id
                              ? 'border-blue-500 text-blue-600'
                              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </nav>
                  </div>
                  <div>
                    {renderResultTable(activeResultTab)}
                  </div>
                </div>
              </>
            )}
            {/* Saved run mismatch review / resolve / comments */}
            {savedRun && (
              <div className="bg-white rounded shadow p-4 mb-4">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">Mismatches / Review</h3>
                    <p className="text-sm text-gray-600">Active run: {savedRun.id}</p>
                  </div>
                  <span className="text-sm text-gray-600">
                    {savedRun.mismatches.filter((mismatch) => !mismatch.resolved).length} open / {savedRun.mismatches.length} total
                  </span>
                </div>
                {savedRun.mismatches.length === 0 ? (
                  <div className="text-gray-500">No unmatched transactions were saved for this run.</div>
                ) : (
                  <div className="space-y-4">
                    {savedRun.mismatches.map((mismatch) => {
                      const transaction = mismatchTransactions.get(mismatch.transaction_id);
                      return (
                        <div key={mismatch.id} className="border rounded p-4">
                          <div className="flex flex-wrap justify-between gap-2 mb-3">
                            <div className="text-sm">
                              <div><span className="font-medium">Mismatch:</span> {mismatch.id}</div>
                              <div><span className="font-medium">Transaction:</span> {mismatch.transaction_id}</div>
                              {transaction && (
                                <div className="text-gray-600">
                                  {new Date(transaction.date).toLocaleDateString()} • {transaction.amount} {transaction.currency} • {transaction.description || "No description"} • {transaction.reference || "No reference"} • {transaction.source || "No source"}
                                </div>
                              )}
                              <div>Type: {mismatch.type}</div>
                            </div>
                            <span className={`self-start px-2 py-1 rounded text-xs font-medium ${
                              mismatch.resolved
                                ? "bg-green-100 text-green-800"
                                : "bg-yellow-100 text-yellow-800"
                            }`}>
                              {mismatch.resolved ? "Resolved" : "Open"}
                            </span>
                          </div>
                          {!mismatch.resolved && (
                            <div className="flex flex-col sm:flex-row gap-2 mb-4">
                              <input
                                aria-label={`Resolution notes for ${mismatch.id}`}
                                type="text"
                                placeholder="Resolution notes"
                                value={resolveNotes[mismatch.id] || ""}
                                onChange={(e) => setResolveNotes((prev) => ({
                                  ...prev,
                                  [mismatch.id]: e.target.value
                                }))}
                                className="p-2 border rounded flex-1"
                              />
                              <button
                                onClick={() => handleResolveMismatch(mismatch.id)}
                                disabled={resolvingMismatchId === mismatch.id}
                                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded disabled:bg-gray-400"
                              >
                                {resolvingMismatchId === mismatch.id ? "Resolving..." : "Resolve"}
                              </button>
                            </div>
                          )}
                          <CommentsPanel
                            transactionId={mismatch.transaction_id}
                            mismatchId={mismatch.id}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 'smart-match':
        return (
          <div className="space-y-6">
            <SmartMatchPanel onMatchUpdate={handleSmartMatchUpdate} />
          </div>
        );

      case 'analytics':
        return (
          <div className="space-y-6">
            <EnhancedAnalytics transactions={transactions} />
          </div>
        );

      case 'audit':
        return <AuditLogPanel />;

      case 'settings':
        return (
          <div className="space-y-6">
            <SettingsPanel />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-200 mb-0 overflow-y-hidden">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={tab => setActiveTab(tab as typeof activeTab)}
        onUploadClick={() => setIsCSVModalOpen(true)}
      />
      <main className="flex-1 bg-white p-8 shadow-md pl-24">
        <div className="flex justify-between items-center overflow-hidden">
          <h1 className="text-3xl font-normal text-gray-900 self-center -mt-9">Reconciliation Dashboard</h1>
          <button
            onClick={handleDeleteAllTransactions}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-2xl flex items-center space-x-2 shadow-md transition-colors mb-5"
          >
            <span>🗑️</span>
            <span>Delete All My Transactions</span>
          </button>
        </div>
        {renderTabContent()}
        <CSVUploadModal
          isOpen={isCSVModalOpen}
          onClose={() => setIsCSVModalOpen(false)}
          onUploadSuccess={handleCSVUploadSuccess}
        />
      </main>
    </div>
  );
}

export default Dashboard; 