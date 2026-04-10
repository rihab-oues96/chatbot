let boundPort: number | null = null;

export const runtimeConfig = {
  setBoundPort: (port: number) => {
    boundPort = port;
  },
  getBoundPort: () => boundPort,
};
