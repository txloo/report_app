import { useState, useRef, useEffect } from 'react';
import DatePicker from 'react-datepicker';

export default function DateRangePicker({ startDate, endDate, onChange }) {
  const [show, setShow] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setShow(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const formatDate = (d) =>
    d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setShow(!show)}
        className="btn-secondary text-sm w-full justify-between"
      >
        <span className={startDate ? 'text-ink' : 'text-ink-tertiary'}>
          {startDate ? `${formatDate(startDate)} - ${formatDate(endDate)}` : 'Filter by date'}
        </span>
        <svg className="w-4 h-4 text-ink-subtle" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
      </button>

      {show && (
        <div className="absolute top-full mt-2 right-0 z-30">
          <div className="bg-surface-2 border border-hairline rounded-linear-lg p-3 shadow-xl">
            <DatePicker
              selectsRange
              startDate={startDate}
              endDate={endDate}
              onChange={(dates) => {
                onChange(dates[0], dates[1]);
                if (dates[0] && dates[1]) setShow(false);
              }}
              inline
              calendarClassName="!bg-transparent !border-0"
            />
            {startDate && (
              <button
                onClick={() => { onChange(null, null); setShow(false); }}
                className="btn-ghost text-xs w-full mt-2"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
