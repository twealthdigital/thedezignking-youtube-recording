import ClassCard from '../components/ClassCard';
import { classes } from '../data/classes';
import { useTitle } from '../hooks/useTitle';

export default function Home() {
  useTitle();
  return (
    <section className="page">
      <h1 className="page__title">Classes</h1>
      {classes.length === 0 ? (
        <p className="empty">No classes yet. Add one in <code>src/data/classes.ts</code>.</p>
      ) : (
        <div className="grid">
          {classes.map((c) => (
            <ClassCard key={c.id} item={c} />
          ))}
        </div>
      )}
    </section>
  );
}
