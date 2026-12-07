import * as React from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { cx } from './cx';

type Variant = 'primary' | 'secondary' | 'text' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<React.ComponentProps<typeof BaseButton>, 'className'> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
}

/** 主要＝墨黑剪紙（紙頁上一頁一個；照片頁用 OutlineButton）；次要＝白紙＋錯位細框；文字；危險。 */
export function Button({ variant = 'primary', size = 'md', block, className, ...props }: ButtonProps) {
  const paper = variant !== 'text';
  return (
    <BaseButton
      {...props}
      data-variant={variant}
      data-size={size}
      data-block={block ? '' : undefined}
      className={cx('cm-btn', paper && 'cm-paper', variant === 'secondary' && 'cm-outline', className)}
    />
  );
}
