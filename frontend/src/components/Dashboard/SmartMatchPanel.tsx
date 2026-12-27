import { useState, useEffect } from 'react';

interface SuggestedMatch {
  id: string;
  transaction1: {
    id: string;
    date: string;
    description: string;
    amount: number;
    source: string;
  };
  transaction2: {
    id: string;
    date: string;
    description: string;
    amount: number;
    source: string;
  };
  confidence: number;
  reason: string;
  status: 'pending' | 'confirmed' | 'rejected';
}

interface SmartMatchPanelProps {
  onMatchUpdate?: (matchId: string, status: 'confirmed' | 'rejected') => void;
}

export default function SmartMatchPanel({ onMatchUpdate }: SmartMatchPanelProps) {
  const [suggestedMatches, setSuggestedMatches] = useState<SuggestedMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'confirmed' | 'rejected'>('all');

  useEffect(() => {
    fetchSuggestedMatches();
  }, []);

  const fetchSuggestedMatches = async () => {
    setLoading(true);
    setError(null);
    try {
      // Check if there are any transactions first
      const transactionsResponse = await fetch('http://localhost:8000/transactions/', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (transactionsResponse.ok) {
        const transactionsData = await transactionsResponse.json();
        const transactions = transactionsData.transactions || transactionsData;
        
        // If no transactions, show empty state
        if (!transactions || transactions.length === 0) {
          setSuggestedMatches([]);
          setLoading(false);
          return;
        }
      }

      // No mock data: just set empty for now (until real API is implemented)
      setSuggestedMatches([]);
      // Uncomment and use this when the backend API is ready:
      /*
      const response = await fetch('http://localhost:8000/api/smart-match/suggestions', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch suggested matches');
      }

      const data = await response.json();
      setSuggestedMatches(data);
      */
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleMatchAction = async (matchId: string, action: 'confirm' | 'reject') => {
    try {
      // For now, just update local state since the API endpoint doesn't exist yet
      // TODO: Replace with actual API call when backend endpoint is implemented
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Update local state
      setSuggestedMatches(prev => 
        prev.map(match => 
          match.id === matchId 
            ? { ...match, status: action === 'confirm' ? 'confirmed' : 'rejected' }
            : match
        )
      );

      // Notify parent component
      onMatchUpdate?.(matchId, action === 'confirm' ? 'confirmed' : 'rejected');
      
      // Uncomment this when the backend API is ready:
      /*
      const response = await fetch(`http://localhost:8000/api/smart-match/${matchId}/${action}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to ${action} match`);
      }

      // Update local state
      setSuggestedMatches(prev => 
        prev.map(match => 
          match.id === matchId 
            ? { ...match, status: action === 'confirm' ? 'confirmed' : 'rejected' }
            : match
        )
      );

      // Notify parent component
      onMatchUpdate?.(matchId, action === 'confirm' ? 'confirmed' : 'rejected');
      */
    } catch (err) {
      alert(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-100';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'text-green-600 bg-green-100';
      case 'rejected': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const filteredMatches = suggestedMatches.filter(match => {
    if (filter === 'all') return true;
    return match.status === filter;
  });

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-1">Heuristic Reference Matcher</h2>
        <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-4 inline-block">
          Coming in v2 — AI-powered suggestions
        </p>
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-2">Loading suggestions...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-1">Heuristic Reference Matcher</h2>
        <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-4 inline-block">
          Coming in v2 — AI-powered suggestions
        </p>
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-2">
        <div>
          <h2 className="text-xl font-semibold">Heuristic Reference Matcher</h2>
          <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1 inline-block">
            Coming in v2 — AI-powered suggestions
          </p>
        </div>
        <button
          onClick={fetchSuggestedMatches}
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md text-sm"
        >
          Refresh
        </button>
      </div>

      {/* Filter Controls */}
      <div className="mb-4">
        <div className="flex space-x-2">
          {(['all', 'pending', 'confirmed', 'rejected'] as const).map((filterOption) => (
            <button
              key={filterOption}
              onClick={() => setFilter(filterOption)}
              className={`px-3 py-1 rounded-md text-sm font-medium ${
                filter === filterOption
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {filterOption.charAt(0).toUpperCase() + filterOption.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Matches List */}
      <div className="space-y-4">
        {filteredMatches.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {filter === 'all' 
              ? 'No smart match suggestions available. Please upload CSV files with transactions first to get AI-powered matching suggestions.'
              : `No ${filter} matches found.`
            }
            {filter === 'all' && (
              <div className="mt-4">
                <p className="text-sm text-gray-400">
                  Upload your bank statements and ERP data to start reconciliation and get smart match suggestions.
                </p>
              </div>
            )}
          </div>
        ) : (
          filteredMatches.map((match) => (
            <div key={match.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(match.status)}`}>
                    {match.status.charAt(0).toUpperCase() + match.status.slice(1)}
                  </span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getConfidenceColor(match.confidence)}`}>
                    {Math.round(match.confidence * 100)}% Confidence
                  </span>
                </div>
                {match.status === 'pending' && (
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleMatchAction(match.id, 'confirm')}
                      className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => handleMatchAction(match.id, 'reject')}
                      className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>

              {/* Transaction Pair */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                <div className="border-l-4 border-blue-500 pl-3">
                  <h4 className="font-medium text-sm text-gray-700">Transaction 1</h4>
                  <p className="text-sm font-semibold">{match.transaction1.description}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(match.transaction1.date).toLocaleDateString()} • 
                    ${match.transaction1.amount.toFixed(2)} • 
                    {match.transaction1.source}
                  </p>
                </div>
                <div className="border-l-4 border-green-500 pl-3">
                  <h4 className="font-medium text-sm text-gray-700">Transaction 2</h4>
                  <p className="text-sm font-semibold">{match.transaction2.description}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(match.transaction2.date).toLocaleDateString()} • 
                    ${match.transaction2.amount.toFixed(2)} • 
                    {match.transaction2.source}
                  </p>
                </div>
              </div>

              {/* Match Reason */}
              <div className="bg-gray-50 p-3 rounded">
                <h5 className="text-sm font-medium text-gray-700 mb-1">Why this match?</h5>
                <p className="text-sm text-gray-600">{match.reason}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Feedback History */}
      {suggestedMatches.some(m => m.status !== 'pending') && (
        <div className="mt-6 pt-6 border-t">
          <h3 className="text-lg font-medium mb-3">Recent Feedback</h3>
          <div className="space-y-2">
            {suggestedMatches
              .filter(m => m.status !== 'pending')
              .slice(0, 5)
              .map((match) => (
                <div key={match.id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">
                    {match.transaction1.description} ↔ {match.transaction2.description}
                  </span>
                  <span className={`px-2 py-1 rounded text-xs ${getStatusColor(match.status)}`}>
                    {match.status}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
} 