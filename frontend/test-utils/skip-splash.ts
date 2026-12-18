// Screen tests start with the app already on screen; __tests__/app/splash.test.tsx shows the
// opening screen on purpose.
import { useSplash } from '@/store/splash';

beforeEach(() => useSplash.setState({ done: true }));
