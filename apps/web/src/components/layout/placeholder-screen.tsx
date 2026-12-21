type PlaceholderScreenProps = { title: string; description: string };

// Stands in for a screen until its feature lands: what will appear here, in one sentence.
export function PlaceholderScreen({ title, description }: PlaceholderScreenProps) {
  return (
    <div className="grid gap-2">
      <h1 className="text-screen-title">{title}</h1>
      <p className="max-w-[65ch] text-body text-muted-foreground">{description}</p>
    </div>
  );
}
