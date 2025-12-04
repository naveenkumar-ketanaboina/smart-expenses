import { Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";

import { getChartColors } from "../utils/chartColors";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function GroupExpenseChart({ byPayer }) {
  if (!byPayer || Object.keys(byPayer).length === 0) return null;

  const labels = Object.keys(byPayer);
  const values = Object.values(byPayer);

  const backgroundColors = getChartColors(labels.length);

  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: backgroundColors,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.7)",
        hoverOffset: 10,
      },
    ],
  };

  const options = {
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          font: { size: 13 },
          padding: 15,
        },
      },
    },
  };

  return (
    <div className="card">
      <h3>Expenses by payer</h3>
      <Pie data={data} options={options} />
    </div>
  );
}
