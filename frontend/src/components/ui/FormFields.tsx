import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ReactNode } from 'react';

interface FieldWrapperProps {
  label?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  id?: string;
  children: (inputId: string) => ReactNode;
}

function FieldWrapper({ label, required, helperText, error, id, children }: FieldWrapperProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className="field-group">
      {label && (
        <label htmlFor={fieldId} className="field-label">
          {label}
          {required && <span className="field-required" aria-hidden="true">*</span>}
        </label>
      )}
      {children(fieldId)}
      {error && <span className="field-error" role="alert">{error}</span>}
      {!error && helperText && <span className="field-helper">{helperText}</span>}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export function Input({ label, helperText, error, required, id, className = '', ...rest }: InputProps) {
  return (
    <FieldWrapper label={label} required={required} helperText={helperText} error={error} id={id}>
      {(fieldId) => (
        <input
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`field-control ${className}`.trim()}
          {...rest}
        />
      )}
    </FieldWrapper>
  );
}

export interface DatePickerProps extends Omit<InputProps, 'type'> {}

export function DatePicker(props: DatePickerProps) {
  return <Input type="date" {...props} />;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  children: ReactNode;
}

export function Select({ label, helperText, error, required, id, className = '', children, ...rest }: SelectProps) {
  return (
    <FieldWrapper label={label} required={required} helperText={helperText} error={error} id={id}>
      {(fieldId) => (
        <select
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`field-control ${className}`.trim()}
          {...rest}
        >
          {children}
        </select>
      )}
    </FieldWrapper>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export function Textarea({ label, helperText, error, required, id, className = '', ...rest }: TextareaProps) {
  return (
    <FieldWrapper label={label} required={required} helperText={helperText} error={error} id={id}>
      {(fieldId) => (
        <textarea
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`field-control ${className}`.trim()}
          style={{ minHeight: '78px', resize: 'vertical' }}
          {...rest}
        />
      )}
    </FieldWrapper>
  );
}
