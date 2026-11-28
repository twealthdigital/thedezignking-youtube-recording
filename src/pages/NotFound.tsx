import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="page">
      <h1 className="page__title">We can’t find that</h1>
      <p className="empty">The class or part you opened doesn’t exist.</p>
      <Link to="/" className="btn btn--red">Go to classes</Link>
    </section>
  );
}
