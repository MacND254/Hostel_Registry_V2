import React from 'react';
import { getPasswordRequirements, getPasswordStrength, validatePassword } from '../utils/passwordPolicy';
import { BRASS_DIM, STAMP_GREEN, STAMP_RED, INK } from './UI';

interface PasswordRequirementsProps {
  password: string;
  label?: string;
  showStrength?: boolean;
}

export const PasswordRequirements: React.FC<PasswordRequirementsProps> = ({
  password,
  label = 'Password',
  showStrength = true,
}) => {
  const { rules } = getPasswordRequirements();
  const validation = validatePassword(password, label);
  const strength = getPasswordStrength(password);

  if (!password) {
    return (
      <ul className="mt-2 space-y-1 text-[11px]" style={{ color: BRASS_DIM }}>
        {rules.map((rule) => (
          <li key={rule}>• {rule}</li>
        ))}
      </ul>
    );
  }

  const strengthColor =
    strength === 'strong' ? STAMP_GREEN : strength === 'fair' ? '#B0812E' : STAMP_RED;

  return (
    <div className="mt-2">
      {showStrength && (
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: strengthColor }}>
          Strength: {strength}
        </div>
      )}
      <ul className="space-y-1 text-[11px]">
        {validation.errors.length === 0 ? (
          <li style={{ color: STAMP_GREEN }}>Password meets all requirements.</li>
        ) : (
          validation.errors.map((error) => (
            <li key={error} style={{ color: STAMP_RED }}>• {error}</li>
          ))
        )}
      </ul>
      {!validation.valid && (
        <p className="mt-2 text-[10px]" style={{ color: INK }}>
          Required for new staff passwords and password changes.
        </p>
      )}
    </div>
  );
};
