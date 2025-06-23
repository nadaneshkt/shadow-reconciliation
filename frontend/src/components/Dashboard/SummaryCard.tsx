// src/components/Dashboard/SummaryCard.tsx



function SummaryCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="bg-blue-100 p-4 rounded-md shadow-md">
      <h2 className="text-gray-500 font-semibold">{title}</h2>
      <p className="text-2xl font-semibold mt-2">{value}</p>
    </div>
  );
}

export default SummaryCard;
