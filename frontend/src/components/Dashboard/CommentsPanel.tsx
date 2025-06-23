// src/components/Dashboard/CommentsPanel.tsx

import { useState } from "react";

interface Comment {
  id: string;
  transaction_id: string;
  comment: string;
  tag?: string | null;
  resolved: boolean;
  created_at: string;
}

interface CommentsPanelProps {
  transactionId: string;
  comments: Comment[];
  onAddComment: (transactionId: string, comment: string) => void;
}

function CommentsPanel({ transactionId, comments = [], onAddComment }: CommentsPanelProps) {
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async () => {
    if (newComment.trim()) {
      setLoading(true);
      setError(null);
      try {
        // Call API to create a new comment
        const response = await fetch(
          `/api/transactions/${transactionId}/comments`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${localStorage.getItem("token")}`
            },
            body: JSON.stringify({ comment: newComment.trim() })
          }
        );

        if (!response.ok) {
          throw new Error("Failed to add comment.");
        }

        // We do not directly add the new Comment here — 
        // we let parent refresh its state afterwards.
        onAddComment(transactionId, newComment.trim()); 
        
        setNewComment('');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "An unknown error occurred.");
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="bg-gray-50 p-4 rounded-md shadow-md">
      <h2 className="text-2xl font-semibold">Comments</h2>

      {/* List comments */}
      <ul className="mb-4">
        {comments.map((item) => (
          <li key={item.id} className="bg-gray-100 p-2 rounded-md mb-2">
            {item.comment}
          </li>
        ))}
      </ul>

      {/* Error message if adding fails */}
      {error && <div className="text-red-500 mb-4">{error}</div>}

      {/* Add new comment */}
      <input
        aria-label="Add Comment"
        type="text"
        value={newComment}
        onChange={(e) => setNewComment(e.target.value)}
        disabled={loading}
        placeholder="Add a comment"
        className="p-2 mr-2 border rounded-md"
      />
      <button
        onClick={handleAdd}
        disabled={!newComment.trim() || loading}
        className="bg-blue-500 text-gray-50 px-4 py-2 rounded-md disabled:bg-gray-300 disabled:cursor-auto">
        {loading ? "Adding…" : "Add Comment"}
      </button>
    </div>
  );
}

export default CommentsPanel;
