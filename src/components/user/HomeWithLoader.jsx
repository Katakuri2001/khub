import React, { useEffect, useState } from 'react';
import Loader from '../Loader';
import { Home } from './Home';

export default function HomeWithLoader() {
  const [showLoader, setShowLoader] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShowLoader(false), 700);
    return () => clearTimeout(t);
  }, []);

  if (showLoader) return <Loader />;
  return <Home />;
}
