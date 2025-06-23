import { useState } from 'react';

export default function SettingsPanel() {
  const [activeTab, setActiveTab] = useState<'matching' | 'integrations' | 'notifications'>('matching');

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-semibold mb-6">Settings</h2>
      
      {/* Tab Navigation */}
      <div className="flex border-b mb-6">
        <button
          onClick={() => setActiveTab('matching')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'matching' 
              ? 'border-b-2 border-blue-500 text-blue-600' 
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Matching Rules
        </button>
        <button
          onClick={() => setActiveTab('integrations')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'integrations' 
              ? 'border-b-2 border-blue-500 text-blue-600' 
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Integrations
        </button>
        <button
          onClick={() => setActiveTab('notifications')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'notifications' 
              ? 'border-b-2 border-blue-500 text-blue-600' 
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Notifications
        </button>
      </div>

      {/* Content */}
      <div className="space-y-6">
        {activeTab === 'matching' && (
          <div>
            <h3 className="text-lg font-medium mb-4">Transaction Matching Rules</h3>
            <p className="text-gray-600">Matching settings configuration coming soon...</p>
          </div>
        )}

        {activeTab === 'integrations' && (
          <div>
            <h3 className="text-lg font-medium mb-4">External Integrations</h3>
            <p className="text-gray-600">Integration settings coming soon...</p>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div>
            <h3 className="text-lg font-medium mb-4">Notification Preferences</h3>
            <p className="text-gray-600">Notification settings coming soon...</p>
          </div>
        )}
      </div>

      {/* Save Button */}
      <div className="mt-8 pt-6 border-t">
        <button
          className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-md font-medium"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
} 