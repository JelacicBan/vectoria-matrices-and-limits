import React, { useMemo } from 'react';
import katex from 'katex';

interface KaTeXMathProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export const KaTeXMath: React.FC<KaTeXMathProps> = React.memo(
  ({ latex, displayMode = false, className = '' }) => {
    const html = useMemo(() => {
      try {
        return katex.renderToString(latex, {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return latex;
      }
    }, [latex, displayMode]);

    return (
      <span
        className={className}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  },
);

KaTeXMath.displayName = 'KaTeXMath';
