import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

export default function DateRangePicker({ startDate, endDate, onStartChange, onEndChange, startLabel = "From", endLabel = "To" }) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="flex items-center gap-1.5">
        <label className="text-xs text-gray-500">{startLabel}</label>
        <DatePicker
          selected={startDate}
          onChange={onStartChange}
          dateFormat="yyyy-MM-dd"
          className="px-2 py-1 text-xs w-32 bg-surface-1 border border-hairline-strong text-ink placeholder:text-ink-tertiary rounded-linear-md shadow-sm focus:outline-none focus:border-brand-primary-focus focus:ring-1 focus:ring-brand-primary-focus/50 transition-colors duration-150"
          placeholderText="Start date"
        />
      </div>
      <div className="flex items-center gap-1.5">
        <label className="text-xs text-gray-500">{endLabel}</label>
        <DatePicker
          selected={endDate}
          onChange={onEndChange}
          dateFormat="yyyy-MM-dd"
          className="px-2 py-1 text-xs w-32 bg-surface-1 border border-hairline-strong text-ink placeholder:text-ink-tertiary rounded-linear-md shadow-sm focus:outline-none focus:border-brand-primary-focus focus:ring-1 focus:ring-brand-primary-focus/50 transition-colors duration-150"
          placeholderText="End date"
        />
      </div>
    </div>
  );
}
