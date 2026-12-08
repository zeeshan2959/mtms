import React from 'react';
import { AlertCircle } from 'lucide-react';

export default function FieldError({ id, message }) {
  if (!message) return null;

  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-300"
      style={{ fontFamily: 'Poppins, sans-serif' }}
    >
      <AlertCircle size={13} className="shrink-0 text-rose-400" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
