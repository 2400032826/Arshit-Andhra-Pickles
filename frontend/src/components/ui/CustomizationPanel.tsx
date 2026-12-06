import React from 'react';
import { Flame } from 'lucide-react';
import { CustomizationOption, SelectedCustomizationInput } from '../../types';
import { formatINR } from '../../lib/utils';

interface CustomizationPanelProps {
  options: CustomizationOption[];
  selections: Record<string, string[]>;
  onChange: (optionId: string, values: string[]) => void;
}

export const buildSelectedCustomizationsPayload = (
  options: CustomizationOption[],
  selections: Record<string, string[]>
): SelectedCustomizationInput[] => {
  const result: SelectedCustomizationInput[] = [];
  for (const opt of options) {
    const selectedVals = (selections[opt._id] || []).filter(Boolean);
    if (selectedVals.length === 0) continue;

    if (opt.type === 'notes' || opt.type === 'special_instructions' || opt.type === 'text') {
      result.push({
        optionId: opt._id,
        label: opt.label,
        selectedValues: selectedVals,
        extraCharge: opt.extraCharge || 0,
      });
    } else {
      let extraCharge = 0;
      const labels: string[] = [];
      for (const val of selectedVals) {
        const choice = opt.choices.find((c) => c.value === val || c.label === val);
        if (choice) {
          extraCharge += choice.extraCharge || 0;
          labels.push(choice.label);
        }
      }
      if (labels.length > 0) {
        result.push({
          optionId: opt._id,
          label: opt.label,
          selectedValues: labels,
          extraCharge,
        });
      }
    }
  }
  return result;
};

export const CustomizationPanel: React.FC<CustomizationPanelProps> = ({
  options,
  selections,
  onChange,
}) => {
  if (!options || options.length === 0) return null;

  return (
    <div className="space-y-5 border-t border-b border-maroon-700/15 py-5">
      {options.map((opt) => {
        const current = selections[opt._id] || [];
        const isMulti = opt.type === 'extra_ingredients' || opt.type === 'multi_select';
        const isText =
          opt.type === 'notes' || opt.type === 'special_instructions' || opt.type === 'text';

        return (
          <div key={opt._id} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-ink-900">
                {opt.label}
                {opt.required && (
                  <span className="ml-1 text-nonveg-600 text-xs font-semibold">*Required</span>
                )}
              </label>
              {isText && opt.extraCharge > 0 && (
                <span className="text-xs font-medium text-maroon-700">
                  +{formatINR(opt.extraCharge)}
                </span>
              )}
            </div>
            {opt.description && (
              <p className="text-xs text-ink-600">{opt.description}</p>
            )}

            {isText ? (
              <textarea
                rows={2}
                value={current[0] || ''}
                onChange={(e) => onChange(opt._id, e.target.value ? [e.target.value] : [])}
                placeholder="E.g. less salt, no garlic, gift packing note..."
                maxLength={300}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-600/60 focus:border-maroon-700 focus:outline-none"
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {opt.choices
                  .filter((c) => c.active !== false)
                  .map((choice) => {
                    const isSelected = current.includes(choice.value);
                    const toggle = () => {
                      if (isMulti) {
                        const next = isSelected
                          ? current.filter((v) => v !== choice.value)
                          : [...current, choice.value];
                        onChange(opt._id, next);
                      } else {
                        if (isSelected && !opt.required) {
                          onChange(opt._id, []);
                        } else {
                          onChange(opt._id, [choice.value]);
                        }
                      }
                    };

                    return (
                      <button
                        key={choice.value}
                        type="button"
                        onClick={toggle}
                        aria-pressed={isSelected}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-pill border text-sm transition-all ${
                          isSelected
                            ? 'bg-maroon-700 text-cream-50 border-maroon-700 font-medium shadow-warm-sm'
                            : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:bg-cream-100'
                        }`}
                      >
                        {opt.type === 'spice_level' && (
                          <Flame
                            className={`w-3.5 h-3.5 ${
                              isSelected ? 'text-gold-300' : 'text-nonveg-600'
                            }`}
                          />
                        )}
                        <span>{choice.label}</span>
                        {choice.extraCharge > 0 && (
                          <span
                            className={`text-xs ${
                              isSelected ? 'text-gold-300' : 'text-maroon-700 font-medium'
                            }`}
                          >
                            +{formatINR(choice.extraCharge)}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
