/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthProvider } from './components/AuthContext';
import TaskFlow from './components/TaskFlow';

export default function App() {
  return (
    <AuthProvider>
      <TaskFlow />
    </AuthProvider>
  );
}
