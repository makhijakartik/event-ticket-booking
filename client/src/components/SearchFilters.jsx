import { useRef, useState } from 'react';
import { CATEGORIES, capitalise } from '../lib/format';
import Field from './Field';
import Icon from './Icon';

/** Name and category up front; the other filters open on request. */
export default function SearchFilters({ onSearch }) {
  const form = useRef(null);
  const [more, setMore] = useState(false);
  const [active, setActive] = useState('');

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setActive(values.category);
    onSearch(values);
  }

  /** The round category buttons are shortcuts for the category box. */
  function pick(category) {
    form.current.elements.category.value = category;
    form.current.requestSubmit();
  }

  return (
    <div className="space-y-4">
      <form
        ref={form}
        onSubmit={submit}
        onReset={() => {
          setActive('');
          onSearch({});
        }}
        className="rounded-3xl bg-white p-4 text-slate-900 shadow-2xl shadow-black/30"
      >
        <div className="grid items-end gap-3 md:grid-cols-[2fr_1fr_auto]">
          <Field label="Name" name="name" placeholder="Search for a show, match or talk" />
          <Field label="Category" name="category" as="select">
            <option value="">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {capitalise(category)}
              </option>
            ))}
          </Field>
          <div className="flex gap-2">
            <button className="btn-primary flex-1">
              <Icon name="search" />
              Search
            </button>
            <button type="reset" className="btn-secondary">
              Clear
            </button>
          </div>
        </div>
        <div className={`mt-3 gap-3 sm:grid-cols-2 lg:grid-cols-5 ${more ? 'grid' : 'hidden'}`}>
          <Field label="Venue" name="venue" placeholder="Any venue" />
          <Field label="From date" name="from" type="date" />
          <Field label="To date" name="to" type="date" />
          <Field label="Min price" name="minPrice" type="number" min="0" step="0.01" />
          <Field label="Max price" name="maxPrice" type="number" min="0" step="0.01" />
        </div>
        <button
          type="button"
          className="mt-3 cursor-pointer text-sm font-semibold text-violet-700 hover:underline"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {more ? 'Fewer filters' : 'Venue, date and price filters'}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {['', ...CATEGORIES].map((category) => (
          <button
            key={category || 'all'}
            type="button"
            aria-pressed={active === category}
            onClick={() => pick(category)}
            className={`btn gap-1.5 px-4 py-1.5 ${active === category ? 'bg-white text-ink' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {category && <Icon name={category} />}
            {category ? capitalise(category) : 'All'}
          </button>
        ))}
      </div>
    </div>
  );
}
