import '../src/style.css';
// Fail closed: interaction stories must use the injected synthetic transport.
window.fetch = async () => {
  throw new Error('Network is disabled in synthetic stories');
};
export default { parameters: { layout: 'fullscreen' } };
