import { useEffect, useState, useCallback } from "react";
import { useAuthContext } from "../context/useAuthContext";
import { useNavigate } from "react-router-dom";
import React from "react";

import SummaryCard from "../components/Dashboard/SummaryCard";
import TransactionsChart from "../components/Dashboard/TransactionsChart";
import ReconciliationTable from "../components/Dashboard/ReconciliationTable";
import CSVUploadModal from "../components/Dashboard/CSVUploadModal";
import SettingsPanel from "../components/Dashboard/SettingsPanel";
import SmartMatchPanel from "../components/Dashboard/SmartMatchPanel";
import EnhancedAnalytics from "../components/Dashboard/EnhancedAnalytics";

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

interface ReconciliationResult {
  exact_matches: TransactionPair[];
  fuzzy_matches: FuzzyMatchGroup[];
  unmatched_a: TransactionRead[];
  unmatched_b: TransactionRead[];
  duplicates_a: TransactionRead[];
  duplicates_b: TransactionRead[];
  settings_used?: Record<string, unknown>;
}

interface Transaction {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  status: string;
  comments: Comment[];
  source?: string;
}

function Dashboard() {
  // Transactions state to track data from table
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCSVModalOpen, setIsCSVModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'reconciliation' | 'smart-match' | 'analytics' | 'settings'>('overview');

  // Add state for source selection
  const [sourceA, setSourceA] = useState<string>('');
  const [sourceB, setSourceB] = useState<string>('');

  const { isAuthenticated } = useAuthContext();

  const navigate = useNavigate();

  // State for reconciliation result
  const [reconResult, setReconResult] = useState<ReconciliationResult | null>(null);
  const [reconLoading, setReconLoading] = useState(false);
  const [reconError, setReconError] = useState<string | null>(null);

  // Add resultTabs and reconciliation tab state at the top level of Dashboard
  const resultTabs = [
    { id: 'exact', label: 'Exact Matches', key: 'exact_matches' },
    { id: 'fuzzy', label: 'Fuzzy Matches', key: 'fuzzy_matches' },
    { id: 'unmatched_a', label: 'Unmatched A', key: 'unmatched_a' },
    { id: 'unmatched_b', label: 'Unmatched B', key: 'unmatched_b' },
    { id: 'duplicates_a', label: 'Duplicates A', key: 'duplicates_a' },
    { id: 'duplicates_b', label: 'Duplicates B', key: 'duplicates_b' },
  ];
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
  }, [reconResult]);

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
  const [reconSettings, setReconSettings] = useState({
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
          amount_tolerance: data.amount_tolerance ?? 0,
          date_tolerance_days: data.date_tolerance_days ?? 0,
          ignore_case_in_reference: data.ignore_case_in_reference ?? false,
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
    // Try PATCH first, if 404 then POST
    const patch = await fetch('http://localhost:8000/settings/reconciliation', {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(reconSettings),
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
        body: JSON.stringify(reconSettings),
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
    try {
      const response = await fetch("http://localhost:8000/transactions/reconcile", {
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
    return null;
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-6">
            {/* Summary cards row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <SummaryCard
                title="Total Transactions"
                value={(transactions?.length || 0).toString()}
              />
              <SummaryCard
                title="Matched Transactions"
                value={(transactions?.filter((t) => t.status === "matched").length || 0).toString()}
              />
              <SummaryCard
                title="Unmatched Transactions"
                value={(transactions?.filter((t) => t.status === "unmatched").length || 0).toString()}
              />
            </div>

            {/* Charts */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Transaction Overview</h2>
              <TransactionsChart data={chartTransactions} />
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
              <div className="space-y-3">
                {transactions?.slice(0, 5).map((transaction) => (
                  <div key={transaction.id} className="flex justify-between items-center p-3 bg-gray-50 rounded">
                    <div>
                      <p className="font-medium">{transaction.description}</p>
                      <p className="text-sm text-gray-600">
                        {new Date(transaction.date).toLocaleDateString()} • ${(Number(transaction.debit) || 0).toFixed(2)}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      transaction.status === 'matched' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {transaction.status}
                    </span>
                  </div>
                )) || []}
              </div>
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
                    value={reconSettings.amount_tolerance}
                    onChange={e => setReconSettings(s => ({ ...s, amount_tolerance: parseFloat(e.target.value) }))}
                    className="mt-1 p-2 border rounded w-full"
                    min={0}
                  />
                </div>
                <div>
                  <label htmlFor="date-tol" className="block text-sm font-medium text-gray-700">Date Tolerance (days)</label>
                  <input
                    id="date-tol"
                    type="number"
                    value={reconSettings.date_tolerance_days}
                    onChange={e => setReconSettings(s => ({ ...s, date_tolerance_days: parseInt(e.target.value) }))}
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
            {/* Reconcile button */}
            <div className="mb-4">
              <button
                onClick={handleReconcile}
                disabled={!sourceA || !sourceB || reconLoading}
                className={`px-6 py-2 rounded text-white font-semibold transition-colors ${reconLoading ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700'}`}
              >
                {reconLoading ? 'Reconciling...' : 'Reconcile'}
              </button>
              {reconError && <div className="text-red-600 mt-2">{reconError}</div>}
            </div>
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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-semibold text-gray-900">Reconciliation Dashboard</h1>
        
            <div className="flex items-center space-x-4">
        {/* CSV Upload Button */}
        <button
          onClick={() => setIsCSVModalOpen(true)}
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md flex items-center space-x-2 transition-colors"
        >
          <span>📁</span>
          <span>Import CSV</span>
        </button>
        <button
          onClick={handleDeleteAllTransactions}
          className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md flex items-center space-x-2 transition-colors"
        >
          <span>🗑️</span>
          <span>Delete All My Transactions</span>
        </button>
      </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8">
            {[
              { id: 'overview', label: 'Overview', icon: '📊' },
              { id: 'transactions', label: 'Transactions', icon: '📋' },
              { id: 'reconciliation', label: 'Reconciliation', icon: '🔄' },
              { id: 'smart-match', label: 'Smart Match', icon: '🤖' },
              { id: 'analytics', label: 'Analytics', icon: '📈' },
              { id: 'settings', label: 'Settings', icon: '⚙️' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'overview' | 'transactions' | 'reconciliation' | 'smart-match' | 'analytics' | 'settings')}
                className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {renderTabContent()}
      </div>

      {/* CSV Upload Modal */}
      <CSVUploadModal
        isOpen={isCSVModalOpen}
        onClose={() => setIsCSVModalOpen(false)}
        onUploadSuccess={handleCSVUploadSuccess}
      />
    </div>
  );
}

export default Dashboard; 