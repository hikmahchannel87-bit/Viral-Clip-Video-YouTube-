
import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ClipDuration } from '../types';
import { CheckIcon } from './icons/CheckIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';

interface ClipDurationSelectorProps {
  value: ClipDuration;
  onChange: (value: ClipDuration) => void;
}

const options: { value: ClipDuration; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: '<30', label: '<30s' },
  { value: '30-60', label: '30s-60s' },
  { value: '60-90', label: '60s-90s' },
  { value: '90-180', label: '90s-3min' },
];

export const ClipDurationSelector: React.FC<ClipDurationSelectorProps> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const handleToggle = () => setIsOpen(prev => !prev);

  const handleSelect = (selectedValue: ClipDuration) => {
    onChange(selectedValue);
    setIsOpen(false);
  };

  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
      setIsOpen(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, handleClickOutside]);

  const selectedLabel = options.find(opt => opt.value === value)?.label || 'Auto';

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="w-full flex items-center justify-between bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span>{selectedLabel}</span>
        <ChevronDownIcon className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className="absolute z-10 top-full mt-2 w-full bg-gray-800 border border-gray-600 rounded-md shadow-lg"
          role="listbox"
        >
          {options.map((option) => (
            <div
              key={option.value}
              onClick={() => handleSelect(option.value)}
              className="flex items-center gap-3 px-4 py-2.5 text-sm cursor-pointer hover:bg-gray-700 transition-colors"
              role="option"
              aria-selected={value === option.value}
            >
              <div className={`w-5 h-5 flex items-center justify-center rounded border-2 ${value === option.value ? 'bg-purple-600 border-purple-600' : 'border-gray-500'}`}>
                {value === option.value && <CheckIcon className="w-3.5 h-3.5 text-white" />}
              </div>
              <span>{option.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
