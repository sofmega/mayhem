import './globals.css';

export const metadata = {
  title: 'ARAM Mayhem Analytics',
  description: 'League of Legends ARAM Mayhem analytics'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
