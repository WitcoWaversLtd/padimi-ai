import React from "react";

const FinancialChart = ({ financialData, maxAmount }) => {
  if (!financialData || financialData.length === 0) return null;
  const barWidth = 40;
  const barSpacing = 10;
  const chartHeight = 150;
  const chartWidth = financialData.length * (barWidth + barSpacing);
  const barMaxHeight = chartHeight - 20;
  const scale = barMaxHeight / (maxAmount || 1);
  return (
    <svg width={chartWidth + 20} height={chartHeight + 20} viewBox="0 0 chartWidth + 20 chartHeight + 20">
      <rect width={chartWidth + 20} height={chartHeight + 20} rx="4" ry="4" fill="#080808" stroke="#39ff14" stroke-width="1" />
      {financialData.map((record, i) => {
        const barHeight = Math.max(0, Math.min(barMaxHeight, (record.amount || 0) * scale));
        const x = i * (barWidth + barSpacing) + 10;
        const y = chartHeight + 20 - barHeight - 10;
        return (
          <g key={record.record_id}>
            <rect x={x} y={y} width={barWidth} height={barHeight} fill="#39ff14" />
            <text x={x + barWidth / 2} y={chartHeight + 30} textAnchor="middle" fontSize="10" fill="#9a9a9a">{record.title || "—"}</text>
          </g>
        );
      })}
    </svg>
  );
};

export default FinancialChart;