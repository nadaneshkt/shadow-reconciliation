// src/components/Dashboard/CommentsPanel.tsx

import { useEffect, useState } from "react";

const API_BASE = "http://localhost:8000";

interface Comment {
  id: string;
  transaction_id: string;
  mismatch_id?: string;
  comment: string | null;
  tag?: string | null;
  resolved: boolean;
  created_at: string;
  updated_at?: string;
}

interface CommentsPanelProps {
  transactionId: string;
  mismatchId: string;
  onCommentAdded?: () => void;
}

function CommentsPanel({ transactionId, mismatchId, onCommentAdded }: CommentsPanelProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadComments = async () => {
      setLoadingComments(true);
      setError(null);
      try {
        const response = await fetch(
          `${API_BASE}/api/comments/transaction/${transactionId}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          },
        );

        if (!response.ok) {
          throw new Error("Failed to load comments.");
        }

        const data = (await response.json()) as Comment[];
        if (!cancelled) {
          setComments(data);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "An unknown error occurred.");
        }
      } finally {
        if (!cancelled) {
          setLoadingComments(false);
        }
      }
    };

    loadComments();

    return () => {
      cancelled = true;
    };
  }, [transactionId]);

  const handleAdd = async () => {
    const comment = newComment.trim();
    if (!comment) return;

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/comments/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          transaction_id: transactionId,
          mismatch_id: mismatchId,
          comment,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const detail = typeof data.detail === "string" ? data.detail : "Failed to add comment.";
        throw new Error(detail);
      }

      const created = (await response.json()) as Comment;
      setComments((prev) => [...prev, created]);
      setNewComment("");
      onCommentAdded?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unknown error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-50 p-4 rounded-md shadow-md">
      <h2 className="text-lg font-semibold mb-2">Comments</h2>

      {loadingComments ? (
        <p className="text-sm text-gray-500 mb-2">Loading comments...</p>
      ) : (
        <ul className="mb-4">
          {comments.length === 0 ? (
            <li className="text-sm text-gray-500 mb-2">No comments yet.</li>
          ) : (
            comments.map((item) => (
              <li key={item.id} className="bg-gray-100 p-2 rounded-md mb-2">
                {item.comment}
              </li>
            ))
          )}
        </ul>
      )}

      {error && <div className="text-red-500 mb-4">{error}</div>}

      <div className="flex gap-2">
        <input
          aria-label="Add Comment"
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          disabled={loading}
          placeholder="Add a comment"
          className="p-2 border rounded-md flex-1"
        />
        <button
          onClick={handleAdd}
          disabled={!newComment.trim() || loading}
          className="bg-blue-500 text-gray-50 px-4 py-2 rounded-md disabled:bg-gray-300 disabled:cursor-auto"
        >
          {loading ? "Adding..." : "Add Comment"}
        </button>
      </div>
    </div>
  );
}

export default CommentsPanel;
