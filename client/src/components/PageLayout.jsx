import styles from '../styles/PageLayout.module.css';

export default function PageLayout({ title, subtitle, actions, children }) {
  return (
    <main className={styles.main}>
      <div className={styles.container}>
        {(title || actions) && (
          <div className={styles.pageHeader}>
            <div className={styles.titleGroup}>
              {title && <h1 className={styles.title}>{title}</h1>}
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            {actions && <div className={styles.actions}>{actions}</div>}
          </div>
        )}
        {children}
      </div>
    </main>
  );
}
