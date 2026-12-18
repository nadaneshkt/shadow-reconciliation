import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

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
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={80}
          label
        >
          {chartData.map((_, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

export default TransactionsChart;
