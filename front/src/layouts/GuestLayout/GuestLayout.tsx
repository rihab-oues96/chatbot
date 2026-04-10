const GuestLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex min-h-screen flex-1 flex-col overflow-hidden">{children}</main>
    </div>
  );
};

export default GuestLayout;