import Audio from "./audio";
import { settings } from "./db";
import "./style.css";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await settings();
  return (
    <html lang="en">
      <body>
        {children}
        {s.audio && <Audio key={s.track} s={s} />}
      </body>
    </html>
  );
}
