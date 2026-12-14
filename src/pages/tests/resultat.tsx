import { useParams } from 'react-router-dom'
import { Resultat as ResultatView } from '~components/Tests/Resultat'

export const Resultat = () => {
  const { id } = useParams()
  return <ResultatView key={id} id={id ?? ''} />
}
