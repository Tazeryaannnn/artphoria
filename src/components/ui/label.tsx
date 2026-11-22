import * as React from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  requiredIndicator?: boolean;
}

const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, children, requiredIndicator, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          'block text-xs font-semibold tracking-wide text-[#0F1533] select-none mb-1.5',
          className
        )}
        {...props}
      >
        {children}
        {requiredIndicator && <span className="text-[#58428B] ml-1">*</span>}
      </label>
    );
  }
);
Label.displayName = 'Label';

export { Label };

