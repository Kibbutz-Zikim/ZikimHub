import { Modal as MantineModal, type ModalProps as MantineModalProps } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

export type ModalProps = MantineModalProps;

/**
 * Mantine's Modal, with a close button that says "Close" next to its × (no icon-only actions,
 * ADR 0009) and is a full-size touch target. To word it differently, pass
 * `closeButtonProps={{ children: t('…') }}`.
 */
export function Modal({ closeButtonProps, ...props }: ModalProps) {
  const { t } = useTranslation('ui');
  return (
    <MantineModal
      closeButtonProps={{
        icon: <IconX size={20} aria-hidden />,
        children: t('close'),
        ...closeButtonProps,
      }}
      {...props}
    />
  );
}
