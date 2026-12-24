import { Modal as MantineModal, type ModalProps as MantineModalProps } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

export type ModalProps = MantineModalProps;

/**
 * Mantine's Modal, with a close button that says "Close" next to its × (no icon-only actions,
 * ADR 0009) and is a full-size touch target. To word it differently, pass
 * `closeButtonProps={{ children: t('…') }}`.
 *
 * Up to about 620 px wide on a computer, and as wide as the screen allows on a phone. Pass `size`
 * for something else.
 */
export function Modal({ closeButtonProps, ...props }: ModalProps) {
  const { t } = useTranslation('ui');
  return (
    <MantineModal
      size="lg"
      closeButtonProps={{
        icon: <IconX size={20} aria-hidden />,
        children: t('close'),
        ...closeButtonProps,
      }}
      {...props}
    />
  );
}
