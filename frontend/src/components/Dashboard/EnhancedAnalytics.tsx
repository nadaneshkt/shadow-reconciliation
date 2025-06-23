import { useState, useEffect } from 'react';

interface Transaction {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  status: string;
}

interface EnhancedAnalyticsProps {
  transactions: Transaction[];
}

export default function EnhancedAnalytics({ transactions }: EnhancedAnalyticsProps) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate loading
    setTimeout(() => setLoading(false), 1000);
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Enhanced Analytics</h2>
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-2">Loading analytics...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Enhanced Analytics</h2>
        <div className="flex space-x-2">
          <button className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm">
            Export CSV
          </button>
          <button className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm">
            Export JSON
          </button>
          <button className="bg-purple-500 hover:bg-purple-600 text-white px-3 py-1 rounded text-sm">
            Export Excel
          </button>
        </div>
      </div>

      <div className="text-center py-8 text-gray-500">
        <p>Enhanced analytics with trend lines and advanced charts coming soon!</p>
        <p className="text-sm mt-2">This will include daily/weekly/monthly trends, source breakdowns, and amount range analysis.</p>
        <p className="text-sm mt-2">Total transactions loaded: {transactions.length}</p>
      </div>
    </div>
  );
} 