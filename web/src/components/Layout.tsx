import Nav from './Nav'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Nav />
      <main className="container mx-auto p-4 pt-6">{children}</main>
    </div>
  )
}
