import { useNavigate } from 'react-router-dom';
import styles from '../styles/ResourceCard.module.css';

export default function ResourceCard({ resource }) {
  const navigate = useNavigate();
  return (
    <div className={styles.card} onClick={() => navigate(`/resources/${resource._id}`)}>
      <h3>{resource.name}</h3>
      <span className={styles.type}>{resource.type.replace('_', ' ')}</span>
      <p>Capacity: {resource.capacity}</p>
      {resource.description && <p className={styles.desc}>{resource.description}</p>}
    </div>
  );
}
