import { PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

interface Transaction {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  status: string;
  comments: string[];
}

function TransactionsChart({ data = [] }: { data: Transaction[] }) {
  // Calculate matched and unmatched from data
  const matched = data.filter((item) => item.status === "matched").length;
  const unmatched = data.filter((item) => item.status === "unmatched").length;

  const chartData = [
    { name: "Matched Transactions", value: matched },
    { name: "Unmatched Transactions", value: unmatched },
  ];

  const COLORS = ["#4ade80", "#f87171"];

  return (
    <div className="bg-gray-50 p-4 rounded-lg shadow-md">
      <h2 className="text-2xl font-semibold">Reconciliation Trends</h2>
      <PieChart width={400} height={400}>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={100}
          label
        >
          {chartData.map((_, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </div>
  );
}

export default TransactionsChart;
