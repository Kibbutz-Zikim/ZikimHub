export { ZikimProvider, type ZikimProviderProps } from './ZikimProvider';
export { normalTheme, highContrastTheme } from './theme';
export { uiResources } from './resources';
export { Avatar, initialsOf, type AvatarProps } from './Avatar';
export { Modal, type ModalProps } from './Modal';
export { UserText, type UserTextProps } from './UserText';
export {
  Page,
  PageHeader,
  AppTile,
  Hero,
  IconBubble,
  OptionCard,
  Section,
  StateMessage,
  type PageHeaderProps,
  type AppTileProps,
  type HeroProps,
  type IconBubbleProps,
  type OptionCardProps,
  type SectionProps,
  type StateMessageProps,
} from './components';

// Approved Mantine building blocks. Sub-apps import these from @zikim/ui,
// never from @mantine/* directly, so the hub controls their defaults.
export {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Card,
  Center,
  Checkbox,
  Container,
  Divider,
  Grid,
  Group,
  Image,
  List,
  Loader,
  NumberInput,
  Paper,
  PasswordInput,
  Radio,
  SegmentedControl,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
