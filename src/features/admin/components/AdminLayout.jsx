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
}) {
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
