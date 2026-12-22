import { motion } from 'framer-motion';
import { Ctx } from '../components/ctx';
import { PageShell } from '../components/ui';
import { DEPARTMENTS, departmentById, DEFAULT_FILTERS } from '../lib/engine';
import { t } from '../lib/i18n';

export default function Departments({ ctx }: { ctx: Ctx }) {
  const max = Math.max(1, ...ctx.deptCounts.map((d) => d.indiaCount));
  return (
    <PageShell title={t(ctx.lang, 'departments')}>
      <p className="sub" style={{ marginTop: -6 }}>
        Departments are the main categories — like LinkedIn job functions + WorkIndia role groups.
        Tap one to see its listings. Department is inferred from each posting; confirm on the official page.
      </p>
      <div className="deptgrid big">
        <motion.button className="depttile" whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
          onClick={() => { ctx.setFilters({ ...DEFAULT_FILTERS }); ctx.go('find'); }}>
          <span className="depticon">◎</span><b>All departments</b>
          <span>{ctx.stats.india} India · {ctx.stats.total} total</span>
        </motion.button>
        {ctx.deptCounts.map((d, i) => (
          <motion.button key={d.id} className={`depttile ${ctx.filters.department === d.id ? 'on' : ''}`}
            whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035 }}
            onClick={() => { ctx.setFilters({ ...ctx.filters, department: d.id }); ctx.go('find'); }}>
            <span className="depticon">{d.icon}</span><b>{d.label}</b>
            <span>{departmentById(d.id).blurb}</span>
            <span>{d.indiaCount} India · {d.count} total{d.internCount ? ` · ${d.internCount} intern` : ''}</span>
            <span className="deptbar"><motion.i initial={{ width: 0 }}
              animate={{ width: `${Math.max(3, (d.indiaCount / max) * 100)}%` }}
              transition={{ duration: 0.7, delay: i * 0.035 }} /></span>
            {ctx.myDepartments.includes(d.id) && <span className="badge edu">MY DEPARTMENT ✓</span>}
          </motion.button>
        ))}
      </div>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Your departments</h2>
        <p>Pick one or more — department fit is 40 of your 100 match points.</p>
        <div className="mydept" style={{ margin: 0 }}>
          {DEPARTMENTS.filter((d) => d.id !== 'other').map((d) => (
            <button key={d.id} className={`deptchip ${ctx.myDepartments.includes(d.id) ? 'on' : ''}`}
              aria-pressed={ctx.myDepartments.includes(d.id)} onClick={() => ctx.toggleDepartment(d.id)}>
              {ctx.myDepartments.includes(d.id) ? '✓ ' : ''}{d.icon} {d.label}
            </button>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
