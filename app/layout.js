import './globals.css';

export const metadata = {
  title: 'Millgram',
  description: 'Твоя социальная сеть',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body className="bg-black text-white antialiased">{children}</body>
    </html>
  );
}
