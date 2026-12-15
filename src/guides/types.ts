export type Guide = {
  name: string; // English exercise name (the same as in the exercise library)
  tags: string[]; // e.g. ['Chest', 'No equipment']
  main: string[]; // main muscles: red on the moving figure
  also: string[]; // muscles that help
  steps: string[];
  tips: string[];
  avoid: string[];
  easier: string;
  easierWhy: string;
  harder: string;
  harderWhy: string;
  hold?: boolean; // a hold (plank, wall sit): the figure stands still, so there is no Pause button
};
