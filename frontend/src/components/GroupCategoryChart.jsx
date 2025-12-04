import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";

import { getChartColors } from "../utils/chartColors";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

export default function GroupCategoryChart({ categoryTotals }) {
  if (!categoryTotals || Object.keys(categoryTotals).length === 0) return null;

  const labels = Object.keys(categoryTotals);
  const values = Object.values(categoryTotals);

  const backgroundColors = getChartColors(labels.length).map(c => `${c}aa`);

  const data = {
    labels,
    datasets: [
      {
        label: "Amount spent",
        data: values,
        backgroundColor: backgroundColors,
        borderColor: getChartColors(labels.length),
        borderWidth: 2,
        borderRadius: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    scales: {
      y: {
        ticks: { font: { size: 13 } },
        grid: { color: "rgba(200,200,200,0.2)" },
      },
      x: {
        ticks: { font: { size: 13 } },
      },
    },
    plugins: {
      legend: { display: false },
    },
  };

  return (
    <div className="card">
      <h3>Spending by category</h3>
      <Bar data={data} options={options} />
    </div>
  );
}
