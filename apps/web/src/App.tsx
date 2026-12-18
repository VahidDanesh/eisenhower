import { QUADRANT_IDS } from '@app/shared';
import { Button } from '@/components/ui/button';

export function App() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Matrix Workspace</h1>
      <p className="text-muted-foreground text-sm">
        Scaffold ready ({QUADRANT_IDS.length} quadrants configured).
      </p>
      <Button type="button">Get started</Button>
    </main>
  );
}

export default App;
