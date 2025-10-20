
import React from 'react';

interface ErrorMessageProps {
  message: string;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
  return (
    <div className="my-8 p-4 bg-red-900/50 border border-red-500 text-red-200 rounded-lg max-w-2xl mx-auto">
      <h3 className="font-bold mb-2">Terjadi Kesalahan</h3>
      <p>{message}</p>
    </div>
  );
};
