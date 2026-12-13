import { CATEGORIES, capitalise } from '../lib/format';
import Field from './Field';

export default function SearchFilters({ onSearch }) {
  function submit(event) {
    event.preventDefault();
    onSearch(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <form
      onSubmit={submit}
      onReset={() => onSearch({})}
      className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Field label="Name" name="name" placeholder="Any name" />
      <Field label="Venue" name="venue" placeholder="Any venue" />
      <Field label="Category" name="category" as="select">
        <option value="">All categories</option>
        {CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {capitalise(category)}
          </option>
        ))}
      </Field>
      <Field label="From date" name="from" type="date" />
      <Field label="To date" name="to" type="date" />
      <Field label="Min price" name="minPrice" type="number" min="0" step="0.01" />
      <Field label="Max price" name="maxPrice" type="number" min="0" step="0.01" />
      <div className="flex items-end gap-2">
        <button className="btn-primary flex-1">Search</button>
        <button type="reset" className="btn-secondary">
          Clear
        </button>
      </div>
    </form>
  );
}
