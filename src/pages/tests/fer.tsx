import { useParams } from 'react-router-dom'
import { TestRunner } from '~components/Tests/Runner'

export const Fer = () => {
  const { id } = useParams()
  return <TestRunner key={id} id={id ?? ''} />
}
