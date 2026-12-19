import Audio from "./audio";
import { settings } from "./db";
import "./style.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {settings().audio && <Audio />}
      </body>
    </html>
  );
}
