import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";
import { getChartColors } from "../utils/chartColors";

ChartJS.register(
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

export default function GroupMonthlyChart({ monthlyTotals }) {
  if (!monthlyTotals || Object.keys(monthlyTotals).length === 0) return null;

  const labels = Object.keys(monthlyTotals).sort(); // YYYY-MM sorted
  const values = labels.map((key) => monthlyTotals[key]);

  const baseColor = getChartColors(1)[0];

  const data = {
    labels,
    datasets: [
      {
        label: "Total spent per month",
        data: values,
        borderColor: baseColor,
        backgroundColor: baseColor + "33",
        pointRadius: 4,
        pointHoverRadius: 5,
        tension: 0.3,
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `$${ctx.parsed.y.toFixed(2)}`,
        },
      },
    },
    scales: {
      y: {
        ticks: {
          callback: (v) => `$${v}`,
        },
        grid: {
          color: "rgba(148,163,184,0.25)",
        },
      },
      x: {
        grid: {
          display: false,
        },
      },
    },
  };

  return (
    <div className="card">
      <h3>Monthly spending</h3>
      <Line data={data} options={options} />
    </div>
  );
}
