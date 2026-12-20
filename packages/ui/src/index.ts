export { ZikimProvider, type ZikimProviderProps } from './ZikimProvider';
export { normalTheme, highContrastTheme } from './theme';
export { uiResources } from './resources';
export {
  Page,
  PageHeader,
  AppTile,
  StateMessage,
  type PageHeaderProps,
  type AppTileProps,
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
  Modal,
  NumberInput,
  Paper,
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
