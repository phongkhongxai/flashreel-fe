import type { ThemeProps } from "../../../theme/useTheme";
import Header from "../../../components/Header";
import Sidebar from "../../../components/Sidebar";

export default function AdminLayout({
  title,
  theme,
  toggleTheme,
  search,
  onSearch,
  onReview,
  children,
}: ThemeProps & { title: string; search?: string; onSearch?: (value: string) => void; onReview?: () => void; children: React.ReactNode }) {
  return (
    <div className="app admin-shell">
      <Sidebar onReview={onReview} />
      <main className="main admin-main">
        <Header
          title={title}
          theme={theme}
          toggleTheme={toggleTheme}
          search={search}
          onSearch={onSearch}
        />
        {children}
      </main>
    </div>
  );
}
